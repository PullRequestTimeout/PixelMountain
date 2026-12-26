import type { Stage } from "#lib/projects.ts";
import { must } from "#lib/server/records.ts";
import type { PageServerLoad } from "./$types";

type Row = {
	id: string;
	name: string;
	contacts: { name: string; is_main: boolean }[];
	projects: { id: string; name: string; stage: Stage }[];
};

export const load: PageServerLoad = async ({ locals }) => ({
	clients: must(
		await locals.supabase
			.from("clients")
			.select("id, name, contacts(name, is_main), projects(id, name, stage)")
			.order("name")
			.overrideTypes<Row[], { merge: false }>()
	)
});
