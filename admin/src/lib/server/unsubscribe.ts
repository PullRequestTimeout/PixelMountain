// Turning emails off and on, from the link in each one. Whoever opens it isn't signed in, so the
// database here is the one that bypasses the rules: limit every query to the link's own contact.
import type { SupabaseClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { describeKinds, KINDS, newlyOff, type Unsubscribed } from "#lib/unsubscribe.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { must, record } from "./records.ts";
import { readStopToken } from "./tokens.ts";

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
