import { fail, redirect } from "@sveltejs/kit";
import { must, read, refused } from "#lib/server/records.ts";
import { SiteFields, TAKEN } from "#lib/server/site-fields.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { supabase } }) => ({
	clients: must(
		await supabase
			.from("clients")
			.select("id, name")
			.order("name")
			.overrideTypes<{ id: string; name: string }[], { merge: false }>()
	)
});

export const actions: Actions = {
	default: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, SiteFields);
		if (invalid) return invalid;
		const added = await supabase.from("sites").insert(fields).select("id").single();
		if (added.error?.code === "23505") return fail(400, { problem: TAKEN });
		const problem = refused(added);
		if (problem) return problem;
		redirect(303, `/sites/${added.data!.id}`);
	}
};
