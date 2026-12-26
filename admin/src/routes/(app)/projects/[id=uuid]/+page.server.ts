import { randomUUID } from "node:crypto";
import { fail } from "@sveltejs/kit";
import { z } from "zod";
import { formatPhone } from "#lib/phone.ts";
import {
	BUSINESSES,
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
	client: { id: string; name: string };
	items: Item[];
};

export const load: PageServerLoad = async ({ locals: { supabase }, params }) => {
	const project = must(
		await supabase
			.from("projects")
			.select(
				`id, name, package, stage, launch_on, known, notes, client:clients(id, name),
				items:project_items(id, key, label, priority, status, waiting_on)`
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
	return { project, activity };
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
const NewItem = z.object({
	label: required("Say what's needed."),
	priority: z.enum(keysOf(PRIORITIES)),
	waiting_on: z.enum(keysOf(WAITING))
});
const ItemId = z.object({ item: z.uuid() });
const ItemChange = ItemId.extend({
	status: z.enum(keysOf(STATUSES)),
	waiting_on: z.enum(keysOf(WAITING))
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
			unsaved(await supabase.from("projects").update(fields).eq("id", params.id).select("id"));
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
		return (
			unsaved(await supabase.from("projects").update({ known }).eq("id", params.id).select("id")) ??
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

	addItem: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, NewItem);
		if (invalid) return invalid;
		const problem = refused(
			await supabase
				.from("project_items")
				.insert({ ...fields, project_id: params.id, key: `added-${randomUUID()}` })
		);
		if (problem) return problem;
		await recordItem(supabase, params.id, "item_added", { label: fields.label });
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
				.update({ status: fields.status, waiting_on })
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
