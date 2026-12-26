import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { keysOf, STAGES } from "../src/lib/projects.ts";
import { createDatabase, queryAs } from "./local-database.ts";

const OWNER = "00000000-0000-0000-0000-000000000001";
const STRANGER = "00000000-0000-0000-0000-000000000002";
let db: PGlite;

const as = (role: string, claims: object, sql: string) => queryAs(db, role, claims, sql);

beforeAll(async () => {
	db = await createDatabase();
	await db.query("insert into private.owner (user_id) values ($1)", [OWNER]);
	await db.exec("insert into public.clients (name) values ('Test client')");
});

describe("database access", () => {
	it("protects every public table", async () => {
		const { rows } = await db.query<{ relname: string }>(
			`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
			 and not (relrowsecurity and relforcerowsecurity)`
		);
		expect(rows).toEqual([]);
	});

	it("lets the owner in with two-factor", async () => {
		const { rows } = await as(
			"authenticated",
			{ sub: OWNER, aal: "aal2" },
			"select name from clients"
		);
		expect(rows).toHaveLength(1);
	});

	it("shows the owner nothing without two-factor", async () => {
		const { rows } = await as(
			"authenticated",
			{ sub: OWNER, aal: "aal1" },
			"select name from clients"
		);
		expect(rows).toHaveLength(0);
	});

	it("shows another account nothing, and refuses its writes", async () => {
		const claims = { sub: STRANGER, aal: "aal2" };
		expect((await as("authenticated", claims, "select name from clients")).rows).toHaveLength(0);
		await expect(
			as("authenticated", claims, "insert into clients (name) values ('x')")
		).rejects.toThrow(/row-level security/);
	});

	it("refuses signed-out visitors on every table", async () => {
		const { rows } = await db.query<{ tablename: string }>(
			"select tablename from pg_tables where schemaname = 'public'"
		);
		expect(rows.length).toBeGreaterThan(10);
		for (const { tablename } of rows)
			await expect(as("anon", {}, `select * from public.${tablename}`)).rejects.toThrow(
				/permission denied/
			);
	});

	it("hides who the owner is", async () => {
		await expect(
			as("authenticated", { sub: STRANGER, aal: "aal2" }, "select * from private.owner")
		).rejects.toThrow(/permission denied/);
	});

	it("doesn't let the log be rewritten", async () => {
		await expect(
			as("authenticated", { sub: OWNER, aal: "aal2" }, "delete from activity")
		).rejects.toThrow(/permission denied/);
	});

	it("deletes everything that belongs to a client, including their part of the log", async () => {
		const owner = { sub: OWNER, aal: "aal2" };
		await db.exec(`
			with c as (insert into clients (name) values ('Leaving') returning id),
				p as (insert into projects (client_id, name) select id, 'Site' from c returning id, client_id),
				i as (insert into project_items (project_id, key, label) select id, 'logo', 'Logo' from p)
			insert into activity (client_id, project_id, kind) select client_id, id, 'project_added' from p`);
		await as("authenticated", owner, "delete from clients where name = 'Leaving'");
		for (const table of ["projects", "project_items", "activity"])
			expect((await db.query(`select * from ${table}`)).rows).toEqual([]);
	});

	it("has the same stages as the app, in the same order", async () => {
		const { rows } = await db.query<{ stage: string }>(
			"select unnest(enum_range(null::project_stage))::text as stage"
		);
		expect(rows.map((r) => r.stage)).toEqual(keysOf(STAGES));
	});

	it("refuses a login that isn't encrypted, or that would be kept over 30 days", async () => {
		const { rows } = await db.query<{ id: string }>(
			`insert into projects (client_id, name) select id, 'Site' from clients returning id`
		);
		const add = (text: string, expires: string) =>
			db.query(
				`insert into credentials (project_id, label, ciphertext, expires_at)
				 values ($1, 'Host', $2, now() + $3::interval)`,
				[rows[0].id, text, expires]
			);
		await expect(add("hunter2", "1 day")).rejects.toThrow(/check constraint/);
		await expect(add("-----BEGIN AGE ENCRYPTED FILE-----\nx", "31 days")).rejects.toThrow(
			/check constraint/
		);
		await expect(add("-----BEGIN AGE ENCRYPTED FILE-----\nx", "30 days")).resolves.toBeTruthy();
	});
});
