import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const OWNER = "00000000-0000-0000-0000-000000000001";
const STRANGER = "00000000-0000-0000-0000-000000000002";
const dir = new URL("../supabase/migrations/", import.meta.url);
let db: PGlite;

// Runs a query the way Supabase would for a signed-in (or signed-out) visitor
async function as(role: string, claims: object, sql: string) {
	return db.transaction(async (tx) => {
		await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
		await tx.exec(`set local role ${role}`);
		return tx.query(sql);
	});
}

beforeAll(async () => {
	db = new PGlite();
	// The parts of Supabase the migrations rely on
	await db.exec(`
		create role anon; create role authenticated; create role service_role bypassrls;
		create schema auth;
		create function auth.jwt() returns jsonb language sql stable as
			$$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
		create function auth.uid() returns uuid language sql stable as
			$$ select (auth.jwt() ->> 'sub')::uuid $$;
		grant usage on schema auth, public to anon, authenticated, service_role;
		grant execute on all functions in schema auth to anon, authenticated, service_role;
	`);
	for (const file of readdirSync(dir).sort())
		await db.exec(readFileSync(new URL(file, dir), "utf8"));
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
