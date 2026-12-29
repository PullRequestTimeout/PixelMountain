// Emails to leads. Jacob copies each one into Gmail and sends it himself. This keeps a record of them.
import type { SupabaseClient } from "@supabase/supabase-js";
import { followUpAfter, outreachProblem, wordsProblem, type Lead } from "#lib/leads.ts";
import type { Words } from "#lib/templates.ts";
import type { Unsubscribed } from "#lib/unsubscribe.ts";
import { CHANGED } from "./messages.ts";

const DATABASE = "Couldn't reach the database. Please try again.";
export const LEAD_COLUMNS = `id, business, name, email, phone, stage, basis, basis_on, found, referrer,
	message, notes, follow_up_on, last_reply_at, client_id, created_at`;

export type SentEmail = Words & { id: string; done_at: string };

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
		.select(`${LEAD_COLUMNS}, messages(id, status, subject, body, done_at)`)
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

// Once he says it's sent. Returns what went wrong, or null
export async function recordOutreach(
	database: SupabaseClient,
	{ lead, blocked, sent }: LoadedLead,
	words: Words,
	now: Date
): Promise<string | null> {
	const problem =
		outreachProblem(lead, { sent: sent.length, blocked }, now) ?? wordsProblem(lead, words);
	if (problem) return problem;

	// Only one of two at once can have this key
	const { error } = await database.from("messages").insert({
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
	const { error: unsaved } = await database
		.from("leads")
		.update({
			follow_up_on: followUpAfter(now),
			...(lead.stage === "new" && { stage: "contacted" })
		})
		.eq("id", lead.id);
	if (unsaved) console.error("Couldn't update a lead after an email:", unsaved.code);
	return null;
}
