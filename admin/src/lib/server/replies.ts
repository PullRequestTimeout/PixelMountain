// Works out which clients and leads have been in touch, from the headers in Jacob's mailbox. A reply holds
// off reminders and check-ins, so he doesn't have to record it. Addresses that aren't in the admin are ignored.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Header } from "./mailbox.ts";
import { record } from "./records.ts";

type Person = {
	name: string;
	email: string | null;
	client_id: string;
	client: { last_heard_at: string | null; last_contacted_at: string | null };
};
type Lead = {
	id: string;
	email: string | null;
	stage: string;
	created_at: string;
	last_reply_at: string | null;
};

// How far back each check looks, so a few missed ones don't matter
export const LOOK_BACK = 7 * 86_400_000;

const newer = (at: Date, than: string | null) => !than || at > new Date(than);

// Safe to run twice: only something newer than what's recorded changes anything
export async function recordMail(
	database: SupabaseClient,
	headers: Header[],
	own: string,
	now: Date
): Promise<{ heard: number; failed: number }> {
	const done = { heard: 0, failed: 0 };
	const [contacts, leads] = await Promise.all([
		database
			.from("contacts")
			.select("name, email, client_id, client:clients(last_heard_at, last_contacted_at)")
			.overrideTypes<Person[], { merge: false }>(),
		database
			.from("leads")
			.select("id, email, stage, created_at, last_reply_at")
			.in("stage", ["new", "contacted", "talking"])
			.overrideTypes<Lead[], { merge: false }>()
	]);
	const problem = contacts.error ?? leads.error;
	if (problem) {
		console.error("Couldn't load who might have written:", problem.code);
		return { ...done, failed: 1 };
	}

	// The newest from, or to, this address. A wrong clock can't put one in the future
	const latest = (email: string | null, sent: boolean) => {
		const address = email?.toLowerCase();
		if (!address || address === own.toLowerCase()) return null;
		const times = headers
			.filter((h) => h.sent === sent && h.people.includes(address))
			.map((h) => Math.min(h.at.getTime(), now.getTime()));
		return times.length ? new Date(Math.max(...times)) : null;
	};
	const save = async (table: string, id: string, fields: object) => {
		const { error } = await database.from(table).update(fields).eq("id", id);
		if (!error) return true;
		console.error("Couldn't record an email:", error.code);
		done.failed++;
		return false;
	};

	const clients = Map.groupBy(contacts.data!, (c) => c.client_id);
	for (const [id, people] of clients) {
		const { client } = people[0];
		const [heard] = people
			.flatMap(({ name, email }) => ({ name, at: latest(email, false) }))
			.filter((p): p is { name: string; at: Date } => !!p.at)
			.toSorted((a, b) => b.at.getTime() - a.at.getTime());
		if (heard && newer(heard.at, client.last_heard_at)) {
			if (await save("clients", id, { last_heard_at: heard.at.toISOString() })) {
				done.heard++;
				await record(database, { client_id: id, kind: "replied", detail: { name: heard.name } });
			}
		}
		const wrote = people
			.map(({ email }) => latest(email, true))
			.filter((at) => !!at)
			.toSorted((a, b) => b.getTime() - a.getTime())[0];
		if (wrote && newer(wrote, client.last_contacted_at))
			await save("clients", id, { last_contacted_at: wrote.toISOString() });
	}

	for (const lead of leads.data!) {
		const at = latest(lead.email, false);
		// What they wrote before they were added is why they were added
		if (!at || !newer(at, lead.last_reply_at) || at <= new Date(lead.created_at)) continue;
		// The next move is his, so there's nothing to chase
		const change = { last_reply_at: at.toISOString(), stage: "talking", follow_up_on: null };
		if (await save("leads", lead.id, change)) done.heard++;
	}
	return done;
}
