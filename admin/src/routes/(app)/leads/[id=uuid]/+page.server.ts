import { error, fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { dev } from "$app/env";
import { FORM_LINK_SECRET, RESEND_API_URL } from "$app/env/private";
import { outreachText } from "#lib/forms/outreach-text.ts";
import { LEAD_STAGES, leadTitle, outreachProblem, templateFor } from "#lib/leads.ts";
import { keysOf } from "#lib/projects.ts";
import { Who, Why } from "#lib/server/lead-fields.ts";
import { loadWords } from "#lib/server/messages.ts";
import { loadLead, recordOutreach } from "#lib/server/outreach.ts";
import { blankIsNull, optional, read, refused, required, unsaved } from "#lib/server/records.ts";
import { leadUnsubscribeLink } from "#lib/server/tokens.ts";
import { fill } from "#lib/templates.ts";
import type { Actions, PageServerLoad } from "./$types";

// The unsubscribe link is made from this page's address, so one copied from this computer wouldn't work
const elsewhere =
	dev && !RESEND_API_URL
		? "Write emails on the live admin, so their unsubscribe link works."
		: null;

export const load: PageServerLoad = async ({ locals: { supabase }, params, url }) => {
	const loaded = await loadLead(supabase, params.id);
	if (!loaded) error(404, "Not found");
	if ("problem" in loaded) error(500, loaded.problem);
	const { lead, blocked, sent } = loaded;
	const words = await loadWords(supabase, templateFor(lead, sent.length));
	if ("problem" in words) error(500, words.problem);
	const now = new Date();
	return {
		lead,
		title: leadTitle(lead),
		blocked,
		sent: sent.map(({ id, subject, body, done_at }) => ({ id, subject, body, done_at })),
		words: fill(words, lead),
		// Everything after the message, copied with it
		ending: outreachText("", leadUnsubscribeLink(lead.id, url.origin, FORM_LINK_SECRET)),
		problem: outreachProblem(lead, { sent: sent.length, blocked }, now) ?? elsewhere,
		now
	};
};

const Status = z.object({
	stage: z.enum(keysOf(LEAD_STAGES)),
	follow_up_on: z
		.union([z.literal(""), z.iso.date("That date doesn't look right.")])
		.transform(blankIsNull)
});
const Notes = z.object({ notes: optional(20_000) });
const Email = z.object({
	subject: required("Write a subject.").transform((text) => text.replace(/\s+/g, " ")),
	body: required("Write a message.", 2000)
});

const change = async (supabase: App.Locals["supabase"], id: string, fields: object) =>
	unsaved(await supabase.from("leads").update(fields).eq("id", id).select("id")) ?? undefined;

export const actions: Actions = {
	details: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Who);
		return invalid ?? change(supabase, params.id, fields);
	},
	why: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Why);
		return invalid ?? change(supabase, params.id, fields);
	},
	status: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Status);
		return invalid ?? change(supabase, params.id, fields);
	},
	notes: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Notes);
		return invalid ?? change(supabase, params.id, fields);
	},

	sent: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Email);
		if (invalid) return invalid;
		const loaded = await loadLead(supabase, params.id);
		if (!loaded) return fail(404, { problem: "This lead was deleted." });
		if ("problem" in loaded) return fail(500, loaded);
		const problem = await recordOutreach(supabase, loaded, fields, new Date());
		if (problem) return fail(400, { problem });
	},

	remove: async ({ params, locals: { supabase } }) => {
		const loaded = await loadLead(supabase, params.id);
		if (!loaded) return fail(404, { problem: "This lead was deleted." });
		if ("problem" in loaded) return fail(500, loaded);
		const { lead, sent } = loaded;
		// The unsubscribe link in an email has to go on working, and with the lead gone it couldn't find them
		if (sent.length && lead.email) {
			const problem = refused(
				await supabase
					.from("suppressions")
					.upsert(
						{ email: lead.email.toLowerCase(), asked: false },
						{ onConflict: "email", ignoreDuplicates: true }
					)
			);
			if (problem) return problem;
		}
		const problem = unsaved(await supabase.from("leads").delete().eq("id", params.id).select("id"));
		if (problem) return problem;
		redirect(303, "/leads");
	}
};
