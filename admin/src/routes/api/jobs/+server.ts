// Run every hour by netlify/functions/hourly.ts, which holds the same secret
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { error, json } from "@sveltejs/kit";
import { FORM_LINK_SECRET, JOB_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { sendEmail } from "#lib/server/email.ts";
import { messageCheck } from "#lib/server/messages.ts";
import { notify, type Notice } from "#lib/server/push.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import { hourlyCheck } from "#lib/server/reminder-forms.ts";
import { upkeep } from "#lib/server/upkeep.ts";
import type { RequestHandler } from "./$types";

// Nobody is signed in, so this uses the key that bypasses the database rules
const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
const digest = (text: string) => createHash("sha256").update(text).digest();

export const POST: RequestHandler = async ({ request, url }) => {
	const given = request.headers.get("authorization") ?? "";
	if (!JOB_SECRET || !timingSafeEqual(digest(given), digest(`Bearer ${JOB_SECRET}`)))
		error(404, "Not found");
	const now = new Date();
	const push = (notice: Notice) => notify(database, pushKeys, notice);
	const sending = {
		origin: url.origin,
		secret: FORM_LINK_SECRET,
		send: sendEmail,
		notify: push
	};
	const { failed } = await upkeep(database, now, push);
	const forms = await hourlyCheck(database, now, sending);
	// Afterwards, because a reminder that's just gone out puts off a check-in
	const messages = await messageCheck(database, now, sending);
	return json({
		sent: forms.sent + messages.sent,
		asked: forms.asked + messages.suggested,
		failed: failed + forms.failed + messages.failed
	});
};
