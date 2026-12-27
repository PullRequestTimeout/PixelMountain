import { error } from "@sveltejs/kit";
import type { Stage, Task } from "#lib/projects.ts";
import { leadTitle, type Lead } from "#lib/leads.ts";
import { ACTIVE, daysUntil, dueSoon, groupForToday, LAUNCHED } from "#lib/projects.ts";
import { loadWaiting, messageTitle } from "#lib/server/messages.ts";
import { must } from "#lib/server/records.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import { loadReminders, waitingFor } from "#lib/server/reminder-forms.ts";
import { isApproved, isDue } from "#lib/server/reminders.ts";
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
	const [forms, messages, leads] = await Promise.all([
		loadReminders(locals.supabase),
		loadWaiting(locals.supabase, "draft"),
		locals.supabase
			.from("leads")
			.select("id, business, name, stage, follow_up_on")
			.in("stage", ["new", "contacted", "talking"])
			.order("created_at")
			.overrideTypes<
				Pick<Lead, "id" | "business" | "name" | "stage" | "follow_up_on">[],
				{ merge: false }
			>()
	]);
	if (!forms || !messages) error(500, "Couldn't reach the database. Please try again.");
	const reminders = forms.flatMap((form) => {
		const { due, state, row } = form;
		// Once he's said yes, there's nothing left for him to do
		if (!isDue(due, now) || isApproved(due, state)) return [];
		return {
			id: row.id,
			action: due.action,
			unsubscribed: state.unsubscribed,
			name: row.contact?.name ?? "Someone",
			client: row.project.client.name,
			items: waitingFor(form)
		};
	});
	return {
		...groupForToday(projects),
		// New ones, and those whose day has come
		leads: must(leads)
			.filter((l) => (l.follow_up_on ? daysUntil(l.follow_up_on, now) <= 0 : l.stage === "new"))
			.map((l) => ({
				id: l.id,
				title: leadTitle(l),
				note: l.stage === "new" ? "New" : "Follow up"
			})),
		due: dueSoon(projects, now),
		reminders,
		messages: messages.map((m) => ({
			id: m.id,
			title: messageTitle(m),
			subject: m.subject
		})),
		pushKey: pushKeys?.publicKey ?? null,
		now
	};
};
