// Saves every table to backups/, which git ignores. Run it with: npm run backup
// Client logins are left out: they're deleted after 30 days, and a backup would keep them
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error("Fill in admin/.env first");
const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false }
});

// Each table, with a column whose values are all different so pages don't overlap
const TABLES = {
	clients: "id",
	contacts: "id",
	projects: "id",
	form_requests: "id",
	project_items: "id",
	form_answers: "request_id,question_id",
	activity: "id",
	vault_key: "id",
	notifications: "id",
	leads: "id",
	messages: "id",
	email_templates: "key",
	suppressions: "email",
	sites: "id",
	site_days: "site_id,day",
	outages: "id",
	site_speeds: "site_id,month",
	security_checks: "id",
	reports: "id"
};
const PAGE = 1000;

const saved = {};
for (const [table, keys] of Object.entries(TABLES)) {
	saved[table] = [];
	for (let from = 0; ; from += PAGE) {
		let query = database.from(table).select("*");
		for (const key of keys.split(",")) query = query.order(key);
		const { data, error } = await query.range(from, from + PAGE - 1);
		// Nothing is written unless all of it was read
		if (error) throw new Error(`Couldn't read ${table}: ${error.message}`);
		saved[table].push(...data);
		if (data.length < PAGE) break;
	}
}

// The tests save somewhere else
const dir = process.argv[2]
	? pathToFileURL(`${process.argv[2]}/`)
	: new URL("../backups/", import.meta.url);
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = new URL(`${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.json`, dir);
writeFileSync(file, JSON.stringify(saved, null, "\t"), { mode: 0o600 });
chmodSync(file, 0o600);
console.log(`Saved to ${decodeURIComponent(file.pathname)}`);
for (const [table, rows] of Object.entries(saved)) console.log(`  ${table}: ${rows.length}`);
