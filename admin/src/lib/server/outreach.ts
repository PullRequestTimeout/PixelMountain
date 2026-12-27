// Emails to leads. Each one is sent by Jacob, one at a time, from his own mailbox.
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { unsubscribeHeaders } from "#lib/forms/email-html.ts";
import { outreachText } from "#lib/forms/outreach-text.ts";
import { followUpAfter, outreachProblem, type Lead } from "#lib/leads.ts";
import { unfinished, type Words } from "#lib/templates.ts";
import type { Unsubscribed } from "#lib/unsubscribe.ts";
import type { Letter } from "./mailbox.ts";
import { CHANGED } from "./messages.ts";
import { leadUnsubscribeLink } from "./tokens.ts";

const DATABASE = "Couldn't reach the database. Please try again.";
export const LEAD_COLUMNS = `id, business, name, email, phone, stage, basis, basis_on, found, referrer,
	message, notes, follow_up_on, last_reply_at, client_id, created_at`;

export type SentEmail = Words & { id: string; done_at: string; mail_id: string | null };

// Whether they've said no, as a lead or as someone's contact
export async function isBlocked(database: SupabaseClient, email: string): Promise<boolean | null> {
	const address = email.toLowerCase();
	const [suppressed, contacts] = await Promise.all([
		database.from("suppressions").select("email").eq("email", address),
		database
			.from("contacts")
			.select("email, unsubscribed")
			.overrideTypes<{ email: string | null; unsubscribed: Unsubscribed }[], { merge: false }>()
	]);
	const problem = suppressed.error ?? contacts.error;
	if (problem) {
		console.error("Couldn't check who has unsubscribed:", problem.code);
		return null;
	}
	return (
		!!suppressed.data!.length ||
		contacts.data!.some((c) => c.email?.toLowerCase() === address && c.unsubscribed.includes("all"))
	);
}

export async function loadLead(database: SupabaseClient, id: string) {
	const { data, error } = await database
		.from("leads")
		.select(`${LEAD_COLUMNS}, messages(id, status, subject, body, done_at, mail_id)`)
		.eq("id", id)
		.maybeSingle()
		.overrideTypes<
			Lead & { messages: (SentEmail & { status: string; done_at: string | null })[] },
			{ merge: false }
		>();
	if (error) {
		console.error("Couldn't load a lead:", error.code);
		return { problem: DATABASE };
	}
	if (!data) return null;
	const { messages, ...lead } = data;
	const blocked = lead.email ? await isBlocked(database, lead.email) : false;
	if (blocked === null) return { problem: DATABASE };
	return {
		lead,
		blocked,
		// Newest first
		sent: messages
			.filter((m): m is typeof m & { done_at: string } => m.status === "sent" && !!m.done_at)
			.toSorted((a, b) => b.done_at.localeCompare(a.done_at))
	};
}
export type LoadedLead = Exclude<Awaited<ReturnType<typeof loadLead>>, null | { problem: string }>;

type Sending = {
	origin: string;
	secret: string;
	// Returns the email's id
	send: (letter: Letter) => Promise<string>;
};

// Returns what went wrong, or null
export async function sendOutreach(
	database: SupabaseClient,
	{ lead, blocked, sent }: LoadedLead,
	words: Words,
	now: Date,
	{ origin, secret, send }: Sending
): Promise<string | null> {
	const problem = outreachProblem(lead, { sent: sent.length, blocked }, now);
	if (problem || !lead.email) return problem;
	const blank = unfinished(words);
	if (blank) return `Fill in ${blank} first.`;
	if (lead.basis === "referral" && !words.body.toLowerCase().includes(lead.referrer.toLowerCase()))
		return `The email has to say that ${lead.referrer} referred you.`;

	// Recorded first, with a key only one of two at once can have
	const id = randomUUID();
	const { error } = await database.from("messages").insert({
		id,
		kind: "outreach",
		key: `outreach:${lead.id}:${sent.length}`,
		lead_id: lead.id,
		status: "sent",
		done_at: now.toISOString(),
		...words
	});
	if (error?.code === "23505") return CHANGED;
	if (error) {
		console.error("Couldn't record an email to a lead:", error.code);
		return DATABASE;
	}

	const unsubscribe = leadUnsubscribeLink(lead.id, origin, secret);
	let mail_id: string;
	try {
		mail_id = await send({
			to: lead.email,
			subject: words.subject,
			text: outreachText(words.body, unsubscribe),
			headers: unsubscribeHeaders({ unsubscribe }),
			after: sent[0]?.mail_id
		});
	} catch (failed) {
		// Not the message: it can quote their address
		const { name, code } = failed as { name: string; code?: string };
		console.error("The mailbox didn't send an email:", code ?? name);
		await database.from("messages").delete().eq("id", id);
		return code === "EAUTH"
			? "Your mailbox refused the password. Check MAIL_PASSWORD."
			: "The email didn't send. Please try again.";
	}
	const [kept, moved] = await Promise.all([
		database.from("messages").update({ mail_id }).eq("id", id),
		database
			.from("leads")
			.update({
				follow_up_on: followUpAfter(now),
				...(lead.stage === "new" && { stage: "contacted" })
			})
			.eq("id", lead.id)
	]);
	const unsaved = kept.error ?? moved.error;
	if (unsaved) console.error("Couldn't update a lead after an email:", unsaved.code);
	return null;
}
