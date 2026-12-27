// The database and notifications for whoever holds an unsubscribe link, who isn't signed in
import { createClient } from "@supabase/supabase-js";
import { FORM_LINK_SECRET, SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import type { Unsubscribed } from "#lib/unsubscribe.ts";
import { notify, type Notice } from "./push.ts";
import { pushKeys } from "./push-keys.ts";
import { changeEmails, findContact, findLead, isLeadOff, stopLead } from "./unsubscribe.ts";

const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

// They're waiting for the page, so don't hold it up for long
const push = (notice: Notice) => notify(database, pushKeys, notice, { timeout: 3000 });

// `lead` is someone Jacob wrote to first, who can only stop everything
export async function emailsOff(token: string): Promise<{ off: Unsubscribed; lead: boolean }> {
	const lead = findLead(token, FORM_LINK_SECRET);
	if (lead) return { off: (await isLeadOff(database, lead)) ? ["all"] : [], lead: true };
	return { off: (await findContact(database, token, FORM_LINK_SECRET)).unsubscribed, lead: false };
}

export async function setEmailsOff(token: string, chosen: Unsubscribed) {
	const lead = findLead(token, FORM_LINK_SECRET);
	if (lead) return stopLead(database, lead, push);
	await changeEmails(database, await findContact(database, token, FORM_LINK_SECRET), chosen, push);
}
