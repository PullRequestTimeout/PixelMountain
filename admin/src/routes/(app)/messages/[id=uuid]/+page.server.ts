import { error, fail } from "@sveltejs/kit";
import { z } from "zod";
import { FORM_LINK_SECRET, JOB_SECRET } from "$app/env/private";
import { emailPreview } from "#lib/forms/email-html.ts";
import { emailProblem, sendEmail } from "#lib/server/email.ts";
import {
	CHANGED,
	finishMessage,
	loadMessage,
	messageEmail,
	messageProblem,
	messageTitle
} from "#lib/server/messages.ts";
import { read, required, unsaved } from "#lib/server/records.ts";
import { inBusinessHours } from "#lib/server/reminders.ts";
import { unfinished } from "#lib/templates.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { supabase }, params, url }) => {
	const message = await loadMessage(supabase, params.id);
	if (!message) error(404, "Not found");
	if ("problem" in message) error(500, message.problem);
	const email = messageEmail(message, url.origin, FORM_LINK_SECRET);
	const { kind, status, client_id, client, project, contact, done_at } = message;
	return {
		kind,
		status,
		done_at,
		title: messageTitle(message),
		client: { id: client_id, name: client.name },
		project,
		contact,
		email,
		preview: email && emailPreview(email),
		problem: messageProblem(message) ?? emailProblem,
		// Whether a report mentions the security check
		secure: !!message.report?.content.secure_on,
		open: inBusinessHours(new Date())
	};
};

const Email = z.object({
	subject: required("Write a subject.").transform((text) => text.replace(/\s+/g, " ")),
	body: required("Write a message.", 2000)
});

const find = async (supabase: App.Locals["supabase"], id: string) => {
	const message = await loadMessage(supabase, id);
	if (!message) return { failed: fail(404, { problem: CHANGED }) };
	if ("problem" in message) return { failed: fail(500, message) };
	return { message };
};

export const actions: Actions = {
	// Goes now, or at the start of the next working day
	send: async ({ request, params, url, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Email);
		if (invalid) return invalid;
		const { message, failed } = await find(supabase, params.id);
		if (failed) return failed;
		const problem = messageProblem(message) ?? emailProblem;
		if (problem) return fail(400, { problem });
		const blank = unfinished(fields);
		if (blank) return fail(400, { problem: `Fill in ${blank} first.` });
		const now = new Date();
		if (!inBusinessHours(now)) {
			if (!JOB_SECRET)
				return fail(400, {
					problem:
						"The hourly check isn't set up, so this can only be sent on a weekday from 9 to 5."
				});
			return (
				unsaved(
					await supabase
						.from("messages")
						.update({ ...fields, status: "approved" })
						.eq("id", params.id)
						.in("status", ["draft", "approved"])
						.select("id")
				) ?? undefined
			);
		}
		const unsent = await finishMessage(supabase, { ...message, ...fields }, now, {
			origin: url.origin,
			secret: FORM_LINK_SECRET,
			send: sendEmail
		});
		if (unsent) return fail(502, { problem: unsent });
	},

	undo: async ({ params, locals: { supabase } }) =>
		unsaved(
			await supabase
				.from("messages")
				.update({ status: "draft" })
				.eq("id", params.id)
				.eq("status", "approved")
				.select("id")
		) ?? undefined,

	texted: async ({ params, locals: { supabase } }) => {
		const { message, failed } = await find(supabase, params.id);
		if (failed) return failed;
		const problem = await finishMessage(supabase, message, new Date(), "texted");
		if (problem) return fail(409, { problem });
	},

	skip: async ({ params, locals: { supabase } }) => {
		const { message, failed } = await find(supabase, params.id);
		if (failed) return failed;
		const problem = await finishMessage(supabase, message, new Date(), "skipped");
		if (problem) return fail(409, { problem });
	}
};
