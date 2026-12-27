import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { keysOf, PACKAGES, STAGES, type Item, type Stage } from "#lib/projects.ts";
import { dayIn, startOfDay } from "#lib/time.ts";
import {
	addProject,
	contactFields,
	must,
	optional,
	read,
	record,
	refused,
	required,
	unsaved
} from "#lib/server/records.ts";
import type { EmailFailed } from "#lib/email-problems.ts";
import type { Unsubscribed } from "#lib/unsubscribe.ts";
import type { Actions, PageServerLoad } from "./$types";

type Contact = {
	id: string;
	name: string;
	email: string | null;
	phone: string | null;
	is_main: boolean;
	unsubscribed: Unsubscribed;
	email_failed: EmailFailed;
};
type Row = {
	id: string;
	name: string;
	notes: string;
	last_heard_at: string | null;
	reminders_paused_until: string | null;
	contacts: Contact[];
	projects: {
		id: string;
		name: string;
		stage: Stage;
		launch_on: string | null;
		items: Pick<Item, "status" | "waiting_on">[];
	}[];
};

export const load: PageServerLoad = async ({ locals, params }) => {
	const client = must(
		await locals.supabase
			.from("clients")
			.select(
				`id, name, notes, last_heard_at, reminders_paused_until, contacts(id, name, email, phone, is_main, unsubscribed, email_failed),
				projects(id, name, stage, launch_on, items:project_items(status, waiting_on))`
			)
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<Row, { merge: false }>()
	);
	client.contacts.sort(
		(a, b) => Number(b.is_main) - Number(a.is_main) || a.name.localeCompare(b.name)
	);
	const now = new Date();
	const until = client.reminders_paused_until;
	return {
		client,
		// The day they start again, once that's still to come
		pausedUntil: until && new Date(until) > now ? dayIn(new Date(until)) : "",
		now
	};
};

const Name = z.object({ name: required("Add the business name.") });
const Notes = z.object({ notes: optional(20_000) });
const Person = z.object({ name: required("Add their name."), ...contactFields });
const Pause = z.object({
	until: z.union([z.literal(""), z.iso.date("That date doesn't look right.")])
});
const PersonId = z.object({ contact: z.uuid() });
const Project = z.object({
	name: required("Give the project a name."),
	package: z.enum(keysOf(PACKAGES), "Choose a package."),
	stage: z.enum(keysOf(STAGES))
});

export const actions: Actions = {
	rename: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Name);
		if (invalid) return invalid;
		return (
			unsaved(await supabase.from("clients").update(fields).eq("id", params.id).select("id")) ??
			undefined
		);
	},

	notes: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Notes);
		if (invalid) return invalid;
		return (
			unsaved(await supabase.from("clients").update(fields).eq("id", params.id).select("id")) ??
			undefined
		);
	},

	heard: async ({ params, locals: { supabase } }) => {
		const last_heard_at = new Date().toISOString();
		const problem = unsaved(
			await supabase.from("clients").update({ last_heard_at }).eq("id", params.id).select("id")
		);
		if (problem) return problem;
		await record(supabase, { client_id: params.id, kind: "heard_from" });
	},

	pause: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Pause);
		if (invalid) return invalid;
		const reminders_paused_until = fields.until ? startOfDay(fields.until).toISOString() : null;
		return (
			unsaved(
				await supabase
					.from("clients")
					.update({ reminders_paused_until })
					.eq("id", params.id)
					.select("id")
			) ?? undefined
		);
	},

	addContact: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Person);
		if (invalid) return invalid;
		const others = await supabase
			.from("contacts")
			.select("id")
			.eq("client_id", params.id)
			.eq("is_main", true);
		const problem = refused(others);
		if (problem) return problem;
		const is_main = !others.data?.length;
		return (
			refused(
				await supabase.from("contacts").insert({ ...fields, client_id: params.id, is_main })
			) ?? undefined
		);
	},

	saveContact: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Person.extend(PersonId.shape));
		if (invalid) return invalid;
		const { contact, ...person } = fields;
		return (
			unsaved(
				await supabase
					.from("contacts")
					// Saving says the address is right, so emails can be tried again
					.update({ ...person, email_failed: null })
					.eq("id", contact)
					.eq("client_id", params.id)
					.select("id")
			) ?? undefined
		);
	},

	makeMain: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, PersonId);
		if (invalid) return invalid;
		// The database allows one main contact, so the old one has to go first
		const cleared = await supabase
			.from("contacts")
			.update({ is_main: false })
			.eq("client_id", params.id)
			.eq("is_main", true)
			.select("id");
		const problem = refused(cleared);
		if (problem) return problem;
		const failed = unsaved(
			await supabase
				.from("contacts")
				.update({ is_main: true })
				.eq("id", fields.contact)
				.eq("client_id", params.id)
				.select("id")
		);
		if (!failed) return;
		for (const { id } of cleared.data ?? [])
			await supabase.from("contacts").update({ is_main: true }).eq("id", id);
		return failed;
	},

	removeContact: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, PersonId);
		if (invalid) return invalid;
		const everyone = await supabase
			.from("contacts")
			.select("id, is_main")
			.eq("client_id", params.id);
		const problem = refused(everyone);
		if (problem) return problem;
		const main = everyone.data?.find((c) => c.is_main);
		if (main?.id === fields.contact && everyone.data!.length > 1)
			return fail(400, { problem: "Make someone else the main contact first." });
		return (
			unsaved(
				await supabase
					.from("contacts")
					.delete()
					.eq("id", fields.contact)
					.eq("client_id", params.id)
					.select("id")
			) ?? undefined
		);
	},

	addProject: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Project);
		if (invalid) return invalid;
		const client = await supabase
			.from("clients")
			.select("name, contacts(email, phone, is_main)")
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<
				{ name: string; contacts: Pick<Contact, "email" | "phone" | "is_main">[] },
				{ merge: false }
			>();
		const problem = refused(client);
		if (problem) return problem;
		if (!client.data) return fail(404, { problem: "This client was deleted." });
		const main = client.data.contacts.find((c) => c.is_main);
		const details = Object.fromEntries(
			Object.entries({ name: client.data.name, phone: main?.phone, email: main?.email }).filter(
				([, value]) => value
			)
		);
		const id = await addProject(supabase, { ...fields, client_id: params.id, known: { details } });
		if (!id) return fail(500, { problem: "That didn't save. Please try again." });
		redirect(303, `/projects/${id}`);
	},

	remove: async ({ params, locals: { supabase } }) => {
		// Takes their contacts, projects, answers and log with it
		const problem = unsaved(
			await supabase.from("clients").delete().eq("id", params.id).select("id")
		);
		if (problem) return problem;
		await record(supabase, { kind: "client_deleted" });
		redirect(303, "/clients");
	}
};
