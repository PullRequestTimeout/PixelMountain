// A Postgres in memory with the real migrations, for tests. Nothing here can reach Supabase.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../supabase/migrations/", import.meta.url);

// `until` stops after that migration, to test what a later one does to rows already there
export async function createDatabase({ until = "9999" } = {}) {
	const db = new PGlite();
	const run = async (wanted: (number: string) => boolean) => {
		for (const file of readdirSync(dir).sort())
			if (wanted(file.slice(0, 4))) await db.exec(readFileSync(new URL(file, dir), "utf8"));
	};
	// The parts of Supabase the migrations rely on
	await db.exec(`
		create role anon; create role authenticated; create role service_role bypassrls;
		create schema auth;
		create function auth.jwt() returns jsonb language sql stable as
			$$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
		create function auth.uid() returns uuid language sql stable as
			$$ select (auth.jwt() ->> 'sub')::uuid $$;
		grant usage on schema auth, public to anon, authenticated, service_role;
		alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
		grant execute on all functions in schema auth to anon, authenticated, service_role;
	`);
	await run((number) => number <= until);
	return Object.assign(db, { migrate: (number: string) => run((n) => n === number) });
}

// Runs a query the way Supabase would for a signed-in (or signed-out) visitor
export function queryAs<T>(
	db: PGlite,
	role: string,
	claims: object,
	sql: string,
	values: unknown[] = []
) {
	return db.transaction(async (tx) => {
		await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
		await tx.exec(`set local role ${role}`);
		return tx.query<T>(sql, values);
	});
}
