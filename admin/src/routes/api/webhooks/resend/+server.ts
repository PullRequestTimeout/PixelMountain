// Resend tells us here when an email bounces. It checks Resend's signature, because nobody is signed in
import { createClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { RESEND_WEBHOOK_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { recordBounce } from "#lib/server/bounces.ts";
import { notify } from "#lib/server/push.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import { isSigned } from "#lib/server/webhooks.ts";
import type { RequestHandler } from "./$types";

const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
const MAX_BYTES = 200_000;

export const POST: RequestHandler = async ({ request }) => {
	// The signature is for the exact text, so it's checked before anything reads it
	const text = await request.text();
	if (
		!RESEND_WEBHOOK_SECRET ||
		text.length > MAX_BYTES ||
		!isSigned(text, request.headers, RESEND_WEBHOOK_SECRET, new Date())
	)
		error(404, "Not found");
	let sent: unknown;
	try {
		sent = JSON.parse(text);
	} catch {
		error(400, "Expected JSON");
	}
	const saved = await recordBounce(database, request.headers.get("svix-id")!, sent, (notice) =>
		notify(database, pushKeys, notice, { timeout: 3000 })
	);
	// Anything but a success, and Resend tries again later
	if (!saved) error(500, "Not saved");
	return new Response(null, { status: 204 });
};
