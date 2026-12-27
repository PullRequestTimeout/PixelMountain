// Runs the real script against a stand-in for Supabase
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, it } from "vitest";
import { answer } from "../e2e/fake-rest.ts";
import { createDatabase } from "./local-database.ts";

const dir = mkdtempSync(join(tmpdir(), "backup-"));
const db = await createDatabase();
let broken = "";
const server = createServer(async (req, res) => {
	const { pathname, searchParams } = new URL(req.url!, "http://localhost");
	const { status, value } = pathname.endsWith(`/${broken}`)
		? { status: 500, value: { message: "Down" } }
		: await answer(db, "service_role", {}, req, searchParams, {});
	res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
});
beforeAll(() => new Promise<void>((resolve) => server.listen(0, resolve)));
afterAll(() => {
	server.close();
	rmSync(dir, { recursive: true });
});

const run = () =>
	promisify(execFile)("node", ["scripts/backup.mjs", dir], {
		env: {
			PATH: process.env.PATH,
			SUPABASE_URL: `http://localhost:${(server.address() as AddressInfo).port}`,
			SUPABASE_SECRET_KEY: "test"
		}
	});

it("saves every row, private to this account, without client logins", async () => {
	await db.exec(`
		insert into clients (name) select 'Client ' || n from generate_series(1, 2001) n;
		insert into projects (client_id, name) select id, 'Site' from clients limit 1;
		insert into credentials (project_id, label, ciphertext)
			select id, 'Host login', '-----BEGIN AGE ENCRYPTED FILE-----' from projects;`);
	const { stdout } = await run();
	expect(stdout).toContain("clients: 2001");
	const [file] = readdirSync(dir);
	const text = readFileSync(join(dir, file), "utf8");
	const { clients } = JSON.parse(text) as { clients: { id: string }[] };
	expect(new Set(clients.map((c) => c.id)).size).toBe(2001);
	expect(text).not.toContain("BEGIN AGE");
	expect(statSync(join(dir, file)).mode & 0o777).toBe(0o600);

	// Every table is either in it or left out on purpose
	const { rows } = await db.query<{ tablename: string }>(
		"select tablename from pg_tables where schemaname = 'public'"
	);
	const leftOut = rows.map((r) => r.tablename).filter((t) => !(t in JSON.parse(text)));
	expect(leftOut.sort()).toEqual(["credentials", "devices", "files", "jobs", "push_subscriptions"]);
});

it("saves nothing if part of it can't be read", async () => {
	broken = "form_answers";
	const before = readdirSync(dir).length;
	await expect(run()).rejects.toThrow(/Couldn't read form_answers/);
	expect(readdirSync(dir)).toHaveLength(before);
});
