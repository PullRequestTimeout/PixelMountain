import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { keysOf, PACKAGES, STAGES } from "#lib/projects.ts";
import {
	addProject,
	contactFields,
	must,
	read,
	record,
	refused,
	required
} from "#lib/server/records.ts";
import type { Lead } from "#lib/leads.ts";
import type { Actions, PageServerLoad } from "./$types";

type From = Pick<Lead, "id" | "business" | "name" | "email" | "phone" | "notes" | "message">;

// A lead who's going ahead, to start from what's known. It's only a help, so a wrong id is ignored
async function findLead(supabase: App.Locals["supabase"], id: string | null): Promise<From | null> {
	if (!z.uuid().safeParse(id).success) return null;
	return must(
		await supabase
			.from("leads")
			.select("id, business, name, email, phone, notes, message")
			.eq("id", id!)
			.maybeSingle()
			.overrideTypes<From, { merge: false }>()
	);
}

export const load: PageServerLoad = async ({ locals: { supabase }, url }) => ({
	lead: await findLead(supabase, url.searchParams.get("lead"))
});

const Fields = z.object({
	business: required("Add the business name."),
	contact: required("Add the main contact's name."),
	...contactFields,
	project: required("Give the project a name."),
	package: z.enum(keysOf(PACKAGES), "Choose a package."),
	stage: z.enum(keysOf(STAGES)),
	lead: z.union([z.literal(""), z.uuid()]).default("")
});

export const actions: Actions = {
	default: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Fields);
		if (invalid) return invalid;
		const { business, contact, email, phone } = fields;

		const lead = await findLead(supabase, fields.lead);
		const notes = [lead?.notes, lead?.message].filter(Boolean).join("\n\n").slice(0, 20_000);
		const added = await supabase
			.from("clients")
			.insert({ name: business, notes })
			.select("id")
			.single();
		const problem = refused(added);
		if (problem) return problem;
		const client_id: string = added.data!.id;
		await record(supabase, { client_id, kind: "client_added" });

		const person = await supabase
			.from("contacts")
			.insert({ client_id, name: contact, email, phone, is_main: true });
		const details = Object.fromEntries(
			Object.entries({ name: business, phone, email }).filter(([, value]) => value)
		);
		const project_id =
			!refused(person) &&
			(await addProject(supabase, {
				client_id,
				name: fields.project,
				package: fields.package,
				stage: fields.stage,
				known: { details }
			}));
		if (!project_id) {
			// Nothing half-made is left behind, so they can just try again
			await supabase.from("clients").delete().eq("id", client_id);
			return fail(500, { problem: "That didn't save. Please try again." });
		}
		if (lead) {
			const { error } = await supabase
				.from("leads")
				.update({ stage: "won", client_id, follow_up_on: null })
				.eq("id", lead.id);
			// The client is saved, so this only leaves the lead to be marked by hand
			if (error) console.error("Couldn't mark a lead as won:", error.code);
		}
		redirect(303, `/clients/${client_id}`);
	}
};
