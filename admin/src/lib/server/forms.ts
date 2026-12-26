// Making and managing client forms, as the signed-in owner.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail } from "@sveltejs/kit";
import { FORM_LINK_SECRET } from "$app/env/private";
import { readAnswers, type AnswerRow } from "#lib/forms/answers.ts";
import { questionsToAsk, type RequestStatus } from "#lib/forms/progress.ts";
import type { Question } from "#lib/forms/types.ts";
import { isActive, isWebsite, type Item, type Known, type Stage } from "#lib/projects.ts";
import { record, refused, unsaved } from "./records.ts";
import { createToken, hashToken, isLinkOpen, newExpiry } from "./tokens.ts";

export const FORM_COLUMNS = `id, status, token_hash, expires_at, completed_at, created_at, questions,
	contact:contacts(name, phone), answers:form_answers(question_id, value, skipped)`;

export type FormRow = {
	id: string;
	status: RequestStatus;
	token_hash: string | null;
	expires_at: string | null;
	completed_at: string | null;
	created_at: string;
	questions: Question[];
	contact: { name: string; phone: string | null } | null;
	answers: AnswerRow[];
};

// What the project page shows. The hash stays on the server
export function viewForm({ token_hash, answers, ...form }: FormRow, origin: string) {
	const token = createToken(form.id, FORM_LINK_SECRET);
	const open = isLinkOpen(form);
	return {
		...form,
		answers: readAnswers(answers),
		expired: !open && ["sent", "started"].includes(form.status),
		// Missing if the secret has changed since the link was made
		link: open && hashToken(token) === token_hash ? `${origin}/f/${token}` : null
	};
}
export type FormView = ReturnType<typeof viewForm>;

const GONE = "This isn't here any more. Refresh the page.";

export async function createForm(supabase: SupabaseClient, project_id: string, contact_id: string) {
	const project = await supabase
		.from("projects")
		.select(
			`package, stage, known, client_id, items:project_items(key, status, waiting_on),
			client:clients(contacts(id, name))`
		)
		.eq("id", project_id)
		.maybeSingle()
		.overrideTypes<
			{
				package: string | null;
				stage: Stage;
				known: Known;
				client_id: string;
				items: Pick<Item, "key" | "status" | "waiting_on">[];
				client: { contacts: { id: string; name: string }[] };
			},
			{ merge: false }
		>();
	const problem = refused(project);
	if (problem) return problem;
	const contact = project.data?.client.contacts.find((c) => c.id === contact_id);
	if (!project.data || !contact) return fail(404, { problem: GONE });
	const { known, items, client_id } = project.data;
	const questions =
		isWebsite(project.data.package) && isActive(project.data) ? questionsToAsk(items, known) : [];
	if (!questions.length)
		return fail(400, { problem: "There's nothing left on the list to ask for." });

	const id = randomUUID();
	const added = await supabase.from("form_requests").insert({
		id,
		project_id,
		contact_id,
		title: "Getting started",
		questions,
		...sent(id)
	});
	return (
		refused(added) ??
		(await asked(supabase, id, project_id, questions)) ??
		(await record(supabase, {
			client_id,
			project_id,
			kind: "form_sent",
			detail: { name: contact.name }
		}))
	);
}

const sent = (id: string) => ({
	status: "sent",
	token_hash: hashToken(createToken(id, FORM_LINK_SECRET)),
	sent_at: new Date().toISOString(),
	expires_at: newExpiry()
});

const asked = async (
	supabase: SupabaseClient,
	request_id: string,
	project_id: string,
	questions: Question[]
) =>
	refused(
		await supabase
			.from("project_items")
			.update({ status: "asked", waiting_on: "client", request_id })
			.eq("project_id", project_id)
			.in(
				"key",
				questions.map((q) => q.id)
			)
			.in("status", ["needed", "asked", "stand_in"])
	);

async function find(supabase: SupabaseClient, project_id: string, id: string) {
	return supabase
		.from("form_requests")
		.select("status, questions, contact:contacts(name), project:projects(client_id)")
		.eq("id", id)
		.eq("project_id", project_id)
		.maybeSingle()
		.overrideTypes<
			{
				status: RequestStatus;
				questions: Question[];
				contact: { name: string } | null;
				project: { client_id: string };
			},
			{ merge: false }
		>();
}

// Turns on a question that was passed to someone else, or a link that ran out
export async function openForm(supabase: SupabaseClient, project_id: string, id: string) {
	const form = await find(supabase, project_id, id);
	const problem = refused(form);
	if (problem) return problem;
	if (!form.data) return fail(404, { problem: GONE });
	const { status, questions, contact, project } = form.data;
	if (!["draft", "sent", "started"].includes(status)) return fail(400, { problem: GONE });
	const change = status === "draft" ? sent(id) : { expires_at: newExpiry() };
	const failed = unsaved(
		await supabase
			.from("form_requests")
			.update(change)
			.eq("id", id)
			.eq("status", status)
			.select("id")
	);
	if (failed || status !== "draft") return failed;
	return (
		(await asked(supabase, id, project_id, questions)) ??
		(await record(supabase, {
			client_id: project.client_id,
			project_id,
			kind: "form_sent",
			detail: { name: contact?.name ?? "" }
		}))
	);
}

// The link stops working straight away. Answers already given are kept
export async function cancelForm(supabase: SupabaseClient, project_id: string, id: string) {
	const form = await find(supabase, project_id, id);
	const problem =
		refused(form) ??
		unsaved(
			await supabase
				.from("form_requests")
				.update({ status: "cancelled" })
				.eq("id", id)
				.eq("project_id", project_id)
				.in("status", ["draft", "sent", "started"])
				.select("id")
		) ??
		refused(
			await supabase
				.from("project_items")
				.update({ status: "needed" })
				.eq("request_id", id)
				.eq("status", "asked")
		);
	if (problem || !form.data) return problem;
	await record(supabase, {
		client_id: form.data.project.client_id,
		project_id,
		kind: "form_cancelled",
		detail: { name: form.data.contact?.name ?? "" }
	});
}
