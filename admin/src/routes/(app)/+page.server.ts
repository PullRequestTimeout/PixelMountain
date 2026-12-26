import type { Stage, Task } from "#lib/projects.ts";
import { ACTIVE, dueSoon, groupForToday, LAUNCHED } from "#lib/projects.ts";
import { must } from "#lib/server/records.ts";
import type { PageServerLoad } from "./$types";

type Row = {
	id: string;
	name: string;
	stage: Stage;
	launch_on: string | null;
	client: { name: string };
	items: Task[];
};

export const load: PageServerLoad = async ({ locals }) => {
	const projects = must(
		await locals.supabase
			.from("projects")
			.select(
				`id, name, stage, launch_on, client:clients(name),
				items:project_items(id, label, priority, status, waiting_on, due_on)`
			)
			.in("stage", [...ACTIVE, ...LAUNCHED])
			.order("created_at")
			.overrideTypes<Row[], { merge: false }>()
	);
	const now = new Date();
	return { ...groupForToday(projects), due: dueSoon(projects, now), now };
};
