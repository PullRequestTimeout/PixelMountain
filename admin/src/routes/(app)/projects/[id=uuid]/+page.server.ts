import { randomUUID } from "node:crypto";
import { fail } from "@sveltejs/kit";
import { z } from "zod";
import { dev } from "$app/env";
import {
	ADDED,
	ANSWERS,
	canAskFor,
	MAX_PICKS,
	SUGGESTIONS,
	suggestedKey,
	suggestionIn
} from "#lib/forms/follow-up.ts";
import { isWebLink } from "#lib/forms/answers.ts";
import { questionsToAsk } from "#lib/forms/progress.ts";
import { formatPhone } from "#lib/phone.ts";
import {
	BUSINESSES,
	finishedAfter,
	isOpen,
	isWebsite,
	keysOf,
	PACKAGES,
	PRIORITIES,
	sortItems,
	STAGES,
	STATUSES,
	WAITING,
	waitingAfter,
	type Activity,
	type Item,
	type Known,
	type Stage,
	type Status,
	type Waiting
} from "#lib/projects.ts";
import {
	cancelForm,
	createFollowUp,
	createForm,
	emailForm,
	FORM_COLUMNS,
	formEmail,
	openForm,
	viewForm,
	type FormRow
} from "#lib/server/forms.ts";
import { lookUpDomain, readDomain } from "#lib/server/domain.ts";
import { collecting, loadRecipient } from "#lib/server/vault-store.ts";
import { emailProblem } from "#lib/server/email.ts";
import {
	blankIsNull,
	must,
	optional,
	read,
	record,
	refused,
	required,
	unsaved
} from "#lib/server/records.ts";
import type { Actions, PageServerLoad } from "./$types";

type Row = {
	id: string;
	name: string;
	package: string | null;
	stage: Stage;
	launch_on: string | null;
	known: Known;
	notes: string;
	client: { id: string; name: string; contacts: { id: string; name: string; is_main: boolean }[] };
	items: Item[];
	forms: FormRow[];
};

export const load: PageServerLoad = async ({ locals: { supabase }, params, url }) => {
	const { forms, ...project } = must(
		await supabase
			.from("projects")
			.select(
				`id, name, package, stage, launch_on, known, notes, client:clients(id, name, contacts(id, name, is_main)),
				items:project_items(id, key, label, priority, status, waiting_on, due_on),
				forms:form_requests(${FORM_COLUMNS})`
			)
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<Row, { merge: false }>()
	);
	project.items = sortItems(project.items);
	// Includes what happened with the client as a whole, such as hearing from them
	const activity = must(
		await supabase
			.from("activity")
			.select("id, kind, detail, created_at")
			.eq("client_id", project.client.id)
			.or(`project_id.eq.${params.id},project_id.is.null`)
			.order("id", { ascending: false })
			.limit(30)
			.overrideTypes<Activity[], { merge: false }>()
	);
	project.client.contacts.sort(
		(a, b) => Number(b.is_main) - Number(a.is_main) || a.name.localeCompare(b.name)
	);
	return {
		project,
		activity,
		// Newest first. A cancelled one is only worth showing for its answers
		forms: forms
			.filter((f) => f.status !== "cancelled" || f.answers.length)
			.toSorted((a, b) => b.created_at.localeCompare(a.created_at))
			.map((f) => {
				const form = viewForm(f, url.origin);
				const website = isWebsite(project.package);
				return { ...form, email: formEmail(form, project.client.name, website, url.origin) };
			}),
		emailProblem,
		toAsk:
			isWebsite(project.package) && isOpen(project)
				? questionsToAsk(project.items, project.known).length
				: 0,
		// The rest, which he writes the questions for
		added: isOpen(project) ? project.items.filter((i) => canAskFor(i, project.stage)) : [],
		// Common ones that aren't on the list yet
		suggestions: isWebsite(project.package)
			? Object.entries(SUGGESTIONS)
					.filter(([name]) => !project.items.some((i) => suggestionIn(i.key) === name))
					.map(([name, { label }]) => ({ name, label }))
			: [],
		canAskLogins: collecting && !!(await loadRecipient(supabase)),
		// Names only. They're opened in the vault
		logins: must(
			await supabase
				.from("credentials")
				.select("id, label")
				.eq("project_id", params.id)
				.order("created_at")
		),
		website: isWebsite(project.package),
		// Links made here point at this computer
		local: dev
	};
};

const Details = z.object({
	name: required("Give the project a name."),
	stage: z.enum(keysOf(STAGES)),
	package: z.union([z.literal(""), z.enum(keysOf(PACKAGES))]).transform(blankIsNull),
	launch_on: z
		.union([z.literal(""), z.iso.date("That date doesn't look right.")])
		.transform(blankIsNull)
});
const KnownFields = z.object({
	name: optional(300),
	phone: optional(300).transform(formatPhone),
	email: optional(300),
	address: optional(300),
	hours: optional(300),
	business: z.union([z.literal(""), z.enum(keysOf(BUSINESSES))]),
	services: optional(3000)
});
const Notes = z.object({ notes: optional(20_000) });
const Day = z
	.union([
		z.literal(""),
		z.iso.date("That date doesn't look right.").refine((day) => day >= "2020", "Check the year.")
	])
	.transform(blankIsNull);
const NewItem = z.object({
	label: required("Say what's needed."),
	priority: z.enum(keysOf(PRIORITIES)),
	waiting_on: z.enum(keysOf(WAITING)),
	due_on: Day
});
const ContactId = z.object({ contact: z.uuid("Choose who it's for.") });
const Picks = z
	.array(
		z.object({
			item: z.uuid(),
			ask: required("Write each question."),
			answer: z.enum(keysOf(ANSWERS)),
			look: optional(2000)
				.refine((url) => !url || isWebLink(url), "The link to show doesn't look right.")
				.transform((url) => url || undefined),
			// One on each line
			choices: optional(1000)
				.transform((text) => [
					...new Set(
						text
							.split("\n")
							.map((line) => line.trim())
							.filter(Boolean)
					)
				])
				.refine((list) => list.length <= MAX_PICKS, `Give them ${MAX_PICKS} choices at most.`)
		})
	)
	.min(1, "Tick something to ask for.")
	.refine(
		(picks) => picks.every((p) => p.answer !== "pick" || p.choices.length > 1),
		"Give them at least 2 choices."
	);
const Suggested = z.array(z.enum(keysOf(SUGGESTIONS))).min(1, "Tick something to add.");
const Domain = z.object({ domain: optional(300) });
const FormId = z.object({ form: z.uuid() });
const FormEmail = FormId.extend({
	subject: required("Write a subject.").transform((text) => text.replace(/\s+/g, " ")),
	body: required("Write a message.", 2000)
});
const ItemId = z.object({ item: z.uuid() });
const ItemChange = ItemId.extend({
	status: z.enum(keysOf(STATUSES)),
	waiting_on: z.enum(keysOf(WAITING)),
	// Left out when the date isn't on screen, which keeps it as it was
	due_on: Day.optional()
});

export const actions: Actions = {
	details: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Details);
		if (invalid) return invalid;
		const before = await supabase
			.from("projects")
			.select("client_id, stage, launch_on")
			.eq("id", params.id)
			.maybeSingle();
		const problem =
			refused(before) ??
			unsaved(
				await supabase
					.from("projects")
					.update({ ...fields, ...(before.data && finishedAfter(before.data.stage, fields.stage)) })
					.eq("id", params.id)
					.select("id")
			);
		if (problem) return problem;

		const log = { client_id: before.data!.client_id, project_id: params.id };
		const { stage, launch_on } = before.data!;
		const entries = [];
		if (stage !== fields.stage)
			entries.push({ ...log, kind: "stage", detail: { from: stage, to: fields.stage } });
		if (launch_on !== fields.launch_on)
			entries.push({ ...log, kind: "launch_date", detail: { to: fields.launch_on ?? "" } });
		await record(supabase, ...entries);
	},

	known: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, KnownFields);
		if (invalid) return invalid;
		const { business, services, ...details } = fields;
		const known: Known = {
			details: Object.fromEntries(Object.entries(details).filter(([, value]) => value)),
			...(business && { business }),
			// One on each line
			services: [...new Set(services.split("\n").map((s) => s.trim()))].filter(Boolean)
		};
		const before = await supabase
			.from("projects")
			.select("known")
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<{ known: Known }, { merge: false }>();
		const problem = refused(before);
		if (problem) return problem;
		// Looked up on its own
		if (before.data?.known.domain) known.domain = before.data.known.domain;
		return (
			unsaved(await supabase.from("projects").update({ known }).eq("id", params.id).select("id")) ??
			undefined
		);
	},

	// Finds out who the domain is with, so the client doesn't have to be asked
	domain: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Domain);
		if (invalid) return invalid;
		const name = readDomain(fields.domain);
		if (!name) return fail(400, { problem: "Enter a domain, like example.ca." });
		const domain = await lookUpDomain(name, new Date());
		if (!domain)
			return fail(404, { problem: `Nothing was found for ${name}. Check the spelling.` });
		const before = await supabase
			.from("projects")
			.select("known")
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<{ known: Known }, { merge: false }>();
		return (
			refused(before) ??
			unsaved(
				await supabase
					.from("projects")
					.update({ known: { ...before.data?.known, domain } })
					.eq("id", params.id)
					.select("id")
			) ??
			undefined
		);
	},

	notes: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Notes);
		if (invalid) return invalid;
		return (
			unsaved(await supabase.from("projects").update(fields).eq("id", params.id).select("id")) ??
			undefined
		);
	},

	createForm: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, ContactId);
		return invalid ?? (await createForm(supabase, params.id, fields.contact)) ?? undefined;
	},

	createFollowUp: async ({ request, params, locals: { supabase } }) => {
		const form = await request.formData();
		const picks = Picks.safeParse(
			form.getAll("item").map((item) => ({
				item,
				ask: form.get(`ask-${item}`),
				answer: form.get(`answer-${item}`),
				look: form.get(`look-${item}`) ?? "",
				choices: form.get(`choices-${item}`) ?? ""
			}))
		);
		if (!picks.success) return fail(400, { problem: picks.error.issues[0].message });
		const { data, error } = ContactId.safeParse({ contact: form.get("contact") });
		if (error) return fail(400, { problem: error.issues[0].message });
		return (await createFollowUp(supabase, params.id, data.contact, picks.data)) ?? undefined;
	},

	openForm: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, FormId);
		return invalid ?? (await openForm(supabase, params.id, fields.form)) ?? undefined;
	},

	emailForm: async ({ request, params, url, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, FormEmail);
		if (invalid) return invalid;
		const { form, ...words } = fields;
		return (await emailForm(supabase, params.id, form, words, url.origin)) ?? undefined;
	},

	stopReminders: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, FormId);
		if (invalid) return invalid;
		return (
			unsaved(
				await supabase
					.from("form_requests")
					.update({ reminders: false })
					.eq("id", fields.form)
					.eq("project_id", params.id)
					.select("id")
			) ?? undefined
		);
	},

	cancelForm: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, FormId);
		return invalid ?? (await cancelForm(supabase, params.id, fields.form)) ?? undefined;
	},

	addItem: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, NewItem);
		if (invalid) return invalid;
		const problem = refused(
			await supabase
				.from("project_items")
				.insert({ ...fields, project_id: params.id, key: `${ADDED}${randomUUID()}` })
		);
		if (problem) return problem;
		await recordItem(supabase, params.id, "item_added", { label: fields.label });
	},

	addSuggested: async ({ request, params, locals: { supabase } }) => {
		const picked = Suggested.safeParse((await request.formData()).getAll("suggestion"));
		if (!picked.success) return fail(400, { problem: "Tick something to add." });
		const items = [...new Set(picked.data)].map((name) => {
			const { label, priority } = SUGGESTIONS[name];
			return { project_id: params.id, key: suggestedKey(name, randomUUID()), label, priority };
		});
		const problem = refused(await supabase.from("project_items").insert(items));
		if (problem) return problem;
		await recordItem(supabase, params.id, "item_added", {
			label: items.map((i) => i.label).join(", ")
		});
	},

	item: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, ItemChange);
		if (invalid) return invalid;
		const before = await supabase
			.from("project_items")
			.select("label, status, waiting_on")
			.eq("id", fields.item)
			.eq("project_id", params.id)
			.maybeSingle()
			.overrideTypes<{ label: string; status: Status; waiting_on: Waiting }, { merge: false }>();
		const problem = refused(before);
		if (problem) return problem;
		if (!before.data) return fail(404, { problem: "This was removed. Refresh the page." });

		const { label, status } = before.data;
		const changed = status !== fields.status;
		const waiting_on = changed ? waitingAfter(fields.status, fields.waiting_on) : fields.waiting_on;
		const failed = unsaved(
			await supabase
				.from("project_items")
				.update({
					status: fields.status,
					waiting_on,
					...(fields.due_on !== undefined && { due_on: fields.due_on })
				})
				.eq("id", fields.item)
				.eq("project_id", params.id)
				.select("id")
		);
		if (failed) return failed;
		if (changed) await recordItem(supabase, params.id, "item_status", { label, to: fields.status });
	},

	removeItem: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, ItemId);
		if (invalid) return invalid;
		const removed = await supabase
			.from("project_items")
			.delete()
			.eq("id", fields.item)
			.eq("project_id", params.id)
			.select("label");
		const problem = unsaved(removed);
		if (problem) return problem;
		await recordItem(supabase, params.id, "item_removed", { label: removed.data![0].label });
	}
};

async function recordItem(
	supabase: App.Locals["supabase"],
	project_id: string,
	kind: string,
	detail: object
) {
	const { data } = await supabase
		.from("projects")
		.select("client_id")
		.eq("id", project_id)
		.maybeSingle();
	if (data) await record(supabase, { client_id: data.client_id, project_id, kind, detail });
}
