// Leads from the public site's contact form, and when to follow one up
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { formatPhone } from "#lib/phone.ts";
import { dayIn } from "#lib/time.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { record } from "./records.ts";
import { inBusinessHours } from "./reminders.ts";

const text = (max: number) =>
	z
		.string()
		.default("")
		.transform((value) => value.trim().slice(0, max));

// The public site has checked these too
export const Enquiry = z.object({
	name: z
		.string()
		.trim()
		.min(1)
		.max(5000)
		.transform((name) => name.slice(0, 200)),
	email: z.email().max(320),
	phone: text(40).transform(formatPhone),
	message: text(8000),
	// What it's about, in words
	topic: text(200)
});

type Open = { id: string; email: string | null; stage: string; message: string };

// Someone already in the admin is noted there, rather than added again. Returns false to say it wasn't saved
export async function addEnquiry(
	database: SupabaseClient,
	{ name, email, phone, message, topic }: z.infer<typeof Enquiry>,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<boolean> {
	const failed = (what: string, { code }: { code: string }) => {
		console.error(`Couldn't ${what} from the contact form:`, code);
		return false;
	};
	const same = (row: { email: string | null }) => row.email?.toLowerCase() === email.toLowerCase();
	const [contacts, leads] = await Promise.all([
		database
			.from("contacts")
			.select("email, client_id, client:clients(name)")
			.overrideTypes<
				{ email: string | null; client_id: string; client: { name: string } }[],
				{ merge: false }
			>(),
		database
			.from("leads")
			.select("id, email, stage, message")
			.in("stage", ["new", "contacted", "talking"])
			.overrideTypes<Open[], { merge: false }>()
	]);
	const problem = contacts.error ?? leads.error;
	if (problem) return failed("check who wrote", problem);

	const contact = contacts.data!.find(same);
	if (contact) {
		const { client_id, client } = contact;
		const { error } = await database
			.from("clients")
			.update({ last_heard_at: now.toISOString() })
			.eq("id", client_id);
		if (error) return failed("note a client's message", error);
		await record(database, { client_id, kind: "wrote", detail: { name } });
		await announce(
			database,
			{
				key: `wrote:${client_id}:${now.getTime()}`,
				client_id,
				title: `${name} used the contact form`,
				body: `${client.name}. Their message is in your email.`,
				url: `/clients/${client_id}`
			},
			push
		);
		return true;
	}

	const wrote = [topic && `About: ${topic}`, message].filter(Boolean).join("\n\n");
	const fresh = { basis: "asked", basis_on: dayIn(now), last_reply_at: now.toISOString() };
	const known = leads.data!.find(same);
	let id = known?.id;
	if (known) {
		const { error } = await database
			.from("leads")
			.update({
				...fresh,
				// Newest first
				message: [wrote, known.message].filter(Boolean).join("\n\n").slice(0, 10_000),
				follow_up_on: null,
				...(known.stage === "contacted" && { stage: "talking" })
			})
			.eq("id", known.id);
		if (error) return failed("update a lead", error);
	} else {
		const { data, error } = await database
			.from("leads")
			.insert({
				...fresh,
				name,
				email,
				phone: phone || null,
				message: wrote,
				found: "The contact form on pixelmountain.ca"
			})
			.select("id")
			.single();
		if (error) return failed("add a lead", error);
		id = data.id as string;
	}
	await announce(
		database,
		{
			key: `lead:${id}:${now.getTime()}`,
			client_id: null,
			title: known ? `${name} wrote again` : `New enquiry from ${name}`,
			body: topic || "They used the contact form.",
			url: `/leads/${id}`
		},
		push
	);
	return true;
}

// Part of the hourly check: tells him once when it's time to write to someone again
export async function followUps(
	database: SupabaseClient,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<{ asked: number; failed: number }> {
	const done = { asked: 0, failed: 0 };
	if (!inBusinessHours(now)) return done;
	const { data, error } = await database
		.from("leads")
		.select("id, name, business, follow_up_on")
		.in("stage", ["new", "contacted", "talking"])
		.lte("follow_up_on", dayIn(now))
		.overrideTypes<
			{ id: string; name: string; business: string; follow_up_on: string }[],
			{ merge: false }
		>();
	if (error) {
		console.error("Couldn't load leads to follow up:", error.code);
		return { ...done, failed: 1 };
	}
	for (const { id, name, business, follow_up_on } of data) {
		const key = `follow:${id}:${follow_up_on}`;
		const { error: told } = await database.from("jobs").insert({ key });
		if (told?.code === "23505") continue;
		if (told) {
			console.error("Couldn't record a follow-up:", told.code);
			done.failed++;
			continue;
		}
		done.asked++;
		await announce(
			database,
			{
				key,
				client_id: null,
				title: `Follow up with ${name}?`,
				body: business || "It's the day you chose.",
				url: `/leads/${id}`
			},
			push
		);
	}
	return done;
}
