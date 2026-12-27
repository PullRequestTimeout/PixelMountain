import { createClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { FORM_LINK_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { openReport } from "#lib/server/reports.ts";
import type { PageServerLoad } from "./$types";

// Clients aren't signed in, so this uses the key that bypasses the database rules. openReport only ever
// reads the link's own report
const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

export const load: PageServerLoad = async ({ params }) => {
	const report = await openReport(database, params.token, FORM_LINK_SECRET);
	if (report === "missing") error(404, "This report isn't here any more.");
	if (report === "failed") error(500, "This report didn't load. Please try again.");
	return report;
};
