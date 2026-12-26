import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { keysOf, PACKAGES, STAGES } from "#lib/projects.ts";
import { addProject, contactFields, read, record, refused, required } from "#lib/server/records.ts";
import type { Actions } from "./$types";

const Fields = z.object({
	business: required("Add the business name."),
	contact: required("Add the main contact's name."),
	...contactFields,
	project: required("Give the project a name."),
	package: z.enum(keysOf(PACKAGES), "Choose a package."),
	stage: z.enum(keysOf(STAGES))
});

export const actions: Actions = {
	default: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Fields);
		if (invalid) return invalid;
		const { business, contact, email, phone } = fields;

		const added = await supabase.from("clients").insert({ name: business }).select("id").single();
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
		redirect(303, `/clients/${client_id}`);
	}
};
