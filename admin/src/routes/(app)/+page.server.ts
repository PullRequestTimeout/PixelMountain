import type { Item, Stage } from "#lib/projects.ts";
import { ACTIVE, groupForToday, LAUNCHED } from "#lib/projects.ts";
import { must } from "#lib/server/records.ts";
import type { PageServerLoad } from "./$types";

type Row = {
	id: string;
	name: string;
	stage: Stage;
	launch_on: string | null;
	client: { name: string };
	items: Pick<Item, "status" | "waiting_on">[];
};

export const load: PageServerLoad = async ({ locals }) => {
	const projects = must(
		await locals.supabase
			.from("projects")
			.select(
				"id, name, stage, launch_on, client:clients(name), items:project_items(status, waiting_on)"
			)
			.in("stage", [...ACTIVE, ...LAUNCHED])
			.order("created_at")
			.overrideTypes<Row[], { merge: false }>()
	);
	return { ...groupForToday(projects), now: new Date() };
};
