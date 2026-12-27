import { error, fail } from "@sveltejs/kit";
import { z } from "zod";
import { FORM_LINK_SECRET, JOB_SECRET } from "$app/env/private";
import { emailProblem, sendEmail } from "#lib/server/email.ts";
import { emailPreview } from "#lib/server/email-html.ts";
import { read, record, refused, unsaved } from "#lib/server/records.ts";
import {
	draft,
	loadReminder,
	sendReminder,
	type ReminderForm
} from "#lib/server/reminder-forms.ts";
import { inBusinessHours, isApproved, isDue } from "#lib/server/reminders.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { supabase }, params, url }) => {
	const form = await loadReminder(supabase, params.id);
	if (!form) error(404, "Not found");
	if ("problem" in form) error(500, form.problem);
	const { row, items, due, state } = form;
	const now = new Date();
	const message = draft(form, url.origin, FORM_LINK_SECRET);
	const step = !due
		? "nothing"
		: !isDue(due, now)
			? "later"
			: isApproved(due, state)
				? "approved"
				: due.action;
	return {
		step: step as "nothing" | "later" | "approved" | "remind" | "hand_over",
		at: due?.at.toISOString() ?? null,
		contact: row.contact,
		project: { id: row.project.id, name: row.project.name },
		client: { id: row.project.client_id, name: row.project.client.name },
		items: items.map(({ id, label }) => ({ id, label })),
		remindersSent: row.reminders_sent,
		message: "problem" in message ? null : { ...message, preview: emailPreview(message.email) },
		unsubscribed: state.unsubscribed,
		problem: "problem" in message ? message.problem : emailProblem,
		open: inBusinessHours(now)
	};
};

const CHANGED = "This has changed. Refresh the page.";

// The form, as long as it's still waiting for him to decide
async function find(supabase: App.Locals["supabase"], id: string, action: "remind" | "hand_over") {
	const form = await loadReminder(supabase, id);
	if (!form) return { failed: fail(404, { problem: CHANGED }) };
	if ("problem" in form) return { failed: fail(500, form) };
	if (!isDue(form.due, new Date()) || form.due.action !== action)
		return { failed: fail(409, { problem: CHANGED }) };
	return { form };
}

const change = async (supabase: App.Locals["supabase"], id: string, fields: object) =>
	unsaved(await supabase.from("form_requests").update(fields).eq("id", id).select("id")) ??
	undefined;

const update = (
	supabase: App.Locals["supabase"],
	{ row }: ReminderForm,
	ids: string[],
	fields: object
) =>
	supabase
		.from("project_items")
		.update(fields)
		.in("id", ids)
		.eq("request_id", row.id)
		.eq("status", "asked")
		.select("id");

const ItemId = z.object({ item: z.uuid() });

export const actions: Actions = {
	// Goes now, or at the start of the next working day
	send: async ({ params, url, locals: { supabase } }) => {
		const { form, failed } = await find(supabase, params.id, "remind");
		if (failed) return failed;
		const message = draft(form, url.origin, FORM_LINK_SECRET);
		const problem = "problem" in message ? message.problem : emailProblem;
		if (problem) return fail(400, { problem });
		const now = new Date();
		if (!inBusinessHours(now)) {
			if (!JOB_SECRET)
				return fail(400, {
					problem:
						"The hourly check isn't set up, so this can only be sent on a weekday from 9 to 5."
				});
			return change(supabase, params.id, { reminder_approved_at: now.toISOString() });
		}
		const unsent = await sendReminder(supabase, form, now, {
			origin: url.origin,
			secret: FORM_LINK_SECRET,
			send: sendEmail
		});
		if (unsent) return fail(502, { problem: unsent });
	},

	undo: ({ params, locals: { supabase } }) =>
		change(supabase, params.id, { reminder_approved_at: null }),

	later: ({ params, locals: { supabase } }) =>
		change(supabase, params.id, {
			reminder_snoozed_at: new Date().toISOString(),
			reminder_approved_at: null
		}),

	stop: ({ params, locals: { supabase } }) =>
		change(supabase, params.id, { reminders: false, reminder_approved_at: null }),

	// It arrived some other way
	received: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, ItemId);
		if (invalid) return invalid;
		const form = await loadReminder(supabase, params.id);
		const item = form && "items" in form && form.items.find((i) => i.id === fields.item);
		if (!item) return fail(409, { problem: CHANGED });
		const problem = unsaved(
			await update(supabase, form, [item.id], { status: "received", waiting_on: "me" })
		);
		if (problem) return problem;
		await record(supabase, {
			client_id: form.row.project.client_id,
			project_id: form.row.project.id,
			kind: "item_status",
			detail: { label: item.label, to: "received" }
		});
	},

	// Carries on without them. A stand-in still has to be approved or replaced before launch
	standIn: async ({ params, locals: { supabase } }) => {
		const { form, failed } = await find(supabase, params.id, "hand_over");
		if (failed) return failed;
		const problem = refused(
			await update(
				supabase,
				form,
				form.items.map((i) => i.id),
				{ status: "stand_in", waiting_on: "me" }
			)
		);
		if (problem) return problem;
		await record(
			supabase,
			...form.items.map((i) => ({
				client_id: form.row.project.client_id,
				project_id: form.row.project.id,
				kind: "item_status",
				detail: { label: i.label, to: "stand_in" }
			}))
		);
	}
};
