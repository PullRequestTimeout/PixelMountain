// Turning emails off and on, from the link in each one. Whoever opens it isn't signed in, so the
// database here is the one that bypasses the rules: limit every query to the link's own contact.
import type { SupabaseClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { describeKinds, KINDS, newlyOff, type Unsubscribed } from "#lib/unsubscribe.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { must, record } from "./records.ts";
import { readLeadStopToken, readStopToken } from "./tokens.ts";

type Contact = {
	id: string;
	name: string;
	client_id: string;
	unsubscribed: Unsubscribed;
	client: { name: string };
};

export async function findContact(
	database: SupabaseClient,
	token: string,
	secret: string
): Promise<Contact> {
	const id = readStopToken(token, secret);
	if (!id) error(404, "This link isn't working");
	return must(
		await database
			.from("contacts")
			.select("id, name, client_id, unsubscribed, client:clients(name)")
			.eq("id", id)
			.maybeSingle()
			.overrideTypes<Contact, { merge: false }>()
	);
}

export async function changeEmails(
	database: SupabaseClient,
	contact: Contact,
	chosen: Unsubscribed,
	push: (notice: Notice) => Promise<number>
): Promise<Unsubscribed> {
	const { id, name, client_id, client, unsubscribed: before } = contact;
	const after: Unsubscribed = chosen.includes("all")
		? ["all"]
		: KINDS.filter((kind) => chosen.includes(kind));
	if (after.join() === before.join()) return after;
	const { error: problem } = await database
		.from("contacts")
		.update({ unsubscribed: after })
		.eq("id", id);
	if (problem) {
		console.error("Couldn't change someone's emails:", problem.code);
		error(500, "That didn't save. Please try again.");
	}
	const off = newlyOff(before, after);
	if (!off.length) {
		await record(database, { client_id, kind: "resubscribed", detail: { name } });
		return after;
	}
	const what = describeKinds(off, "conjunction");
	await record(database, { client_id, kind: "unsubscribed", detail: { name, what } });
	await announce(
		database,
		{
			// Different each time, so a later change is listed too
			key: `stop:${id}:${Date.now()}`,
			client_id,
			title: `${name} unsubscribed from ${what}`,
			body: `${client.name}. You can still text or call them.`,
			url: `/clients/${client_id}`
		},
		push
	);
	return after;
}

// The same for someone Jacob wrote to first. All they can do is stop every email. Nobody is found once
// the lead has been deleted, which stops them too
export const findLead = readLeadStopToken;

export async function isLeadOff(database: SupabaseClient, id: string): Promise<boolean> {
	const lead = await loadLeadEmail(database, id);
	if (!lead?.email) return true;
	const { data, error: problem } = await database
		.from("suppressions")
		.select("email")
		.eq("email", lead.email.toLowerCase())
		.eq("asked", "true");
	if (problem) {
		console.error("Couldn't check an unsubscribed address:", problem.code);
		error(500, "Couldn't reach the database. Please try again.");
	}
	return !!data.length;
}

async function loadLeadEmail(database: SupabaseClient, id: string) {
	const { data, error: problem } = await database
		.from("leads")
		.select("business, name, email")
		.eq("id", id)
		.maybeSingle()
		.overrideTypes<{ business: string; name: string; email: string | null }, { merge: false }>();
	if (!problem) return data;
	console.error("Couldn't load a lead who's unsubscribing:", problem.code);
	error(500, "Couldn't reach the database. Please try again.");
}

export async function stopLead(
	database: SupabaseClient,
	id: string,
	push: (notice: Notice) => Promise<number>
): Promise<void> {
	const lead = await loadLeadEmail(database, id);
	if (!lead?.email || (await isLeadOff(database, id))) return;
	const email = lead.email.toLowerCase();
	const contacts = await database
		.from("contacts")
		.select("id, email")
		.overrideTypes<{ id: string; email: string | null }[], { merge: false }>();
	// They may be a client by now, and they've asked for every email to stop
	const same = (contacts.data ?? []).filter((c) => c.email?.toLowerCase() === email);
	const results = [
		contacts,
		await database.from("suppressions").upsert({ email, asked: true }, { onConflict: "email" }),
		await database.from("leads").update({ follow_up_on: null }).eq("id", id),
		...(same.length
			? [
					await database
						.from("contacts")
						.update({ unsubscribed: ["all"] })
						.in(
							"id",
							same.map((c) => c.id)
						)
				]
			: [])
	];
	const problem = results.find((r) => r.error)?.error;
	if (problem) {
		console.error("Couldn't unsubscribe a lead:", problem.code);
		error(500, "That didn't save. Please try again.");
	}
	await announce(
		database,
		{
			key: `stop-lead:${id}`,
			client_id: null,
			title: `${lead.name} unsubscribed`,
			body: `${lead.business ? `${lead.business}. ` : ""}They can't be emailed from here again.`,
			url: `/leads/${id}`
		},
		push
	);
}
