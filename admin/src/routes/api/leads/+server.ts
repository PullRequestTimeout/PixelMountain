// The public site's contact form adds a lead here. It sends its own email first, so nothing is lost if
// this fails. Nobody is signed in, so it checks a secret that both sites hold
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { LEAD_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { addEnquiry, Enquiry } from "#lib/server/leads.ts";
import { notify } from "#lib/server/push.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import type { RequestHandler } from "./$types";

const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
const digest = (text: string) => createHash("sha256").update(text).digest();
const MAX_BYTES = 100_000;

export const POST: RequestHandler = async ({ request }) => {
	const given = request.headers.get("authorization") ?? "";
	if (!LEAD_SECRET || !timingSafeEqual(digest(given), digest(`Bearer ${LEAD_SECRET}`)))
		error(404, "Not found");
	const text = await request.text();
	if (text.length > MAX_BYTES) error(413, "Too long");
	let sent: unknown;
	try {
		sent = JSON.parse(text);
	} catch {
		error(400, "Expected JSON");
	}
	const { data } = Enquiry.safeParse(sent);
	if (!data) error(400, "Something was missing");
	// Their thank you is waiting on this
	const saved = await addEnquiry(database, data, new Date(), (notice) =>
		notify(database, pushKeys, notice, { timeout: 2000 })
	);
	if (!saved) error(500, "Not saved");
	return new Response(null, { status: 204 });
};
