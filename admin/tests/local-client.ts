// A Supabase client that reads and writes the database in memory, with the key that bypasses the rules
import type { IncomingMessage } from "node:http";
import type { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { answer } from "../e2e/fake-rest.ts";

export const clientFor = (db: () => PGlite) =>
	createClient("http://localhost", "x", {
		auth: { persistSession: false },
		global: {
			fetch: async (input, init) => {
				const url = new URL(String(input));
				const headers = Object.fromEntries(new Headers(init?.headers));
				const request = { url: url.href, method: init?.method ?? "GET", headers };
				const { status, value } = await answer(
					db(),
					"service_role",
					{},
					request as unknown as IncomingMessage,
					url.searchParams,
					init?.body ? JSON.parse(String(init.body)) : {}
				);
				return new Response(JSON.stringify(value), { status });
			}
		}
	});
