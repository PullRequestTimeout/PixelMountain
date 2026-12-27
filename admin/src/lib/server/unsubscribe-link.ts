// The database and notifications for whoever holds an unsubscribe link, who isn't signed in
import { createClient } from "@supabase/supabase-js";
import { FORM_LINK_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import type { Unsubscribed } from "#lib/unsubscribe.ts";
import { notify } from "./push.ts";
import { pushKeys } from "./push-keys.ts";
import { changeEmails, findContact } from "./unsubscribe.ts";

const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

export const emailsOff = async (token: string) =>
	(await findContact(database, token, FORM_LINK_SECRET)).unsubscribed;

export const setEmailsOff = async (token: string, chosen: Unsubscribed) =>
	changeEmails(
		database,
		await findContact(database, token, FORM_LINK_SECRET),
		chosen,
		// They're waiting for the page, so don't hold it up for long
		(notice) => notify(database, pushKeys, notice, { timeout: 3000 })
	);
