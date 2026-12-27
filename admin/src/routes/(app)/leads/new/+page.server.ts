import { redirect } from "@sveltejs/kit";
import { Who, Why } from "#lib/server/lead-fields.ts";
import { read, refused } from "#lib/server/records.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
	default: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Who.extend(Why.shape));
		if (invalid) return invalid;
		const added = await supabase.from("leads").insert(fields).select("id").single();
		const problem = refused(added);
		if (problem) return problem;
		redirect(303, `/leads/${added.data!.id}`);
	}
};
