// Making and managing client forms, as the signed-in owner.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail } from "@sveltejs/kit";
import { FORM_LINK_SECRET } from "$app/env/private";
import { readAnswers, type AnswerRow } from "#lib/forms/answers.ts";
import {
	canAskFor,
	followUpQuestions,
	type AnswerKind,
	type Extras
} from "#lib/forms/follow-up.ts";
import { describeFailed, type EmailFailed } from "#lib/email-problems.ts";
import { questionsToAsk, type RequestStatus } from "#lib/forms/progress.ts";
import { askToQuote, invite, reminder, type OutgoingEmail } from "#lib/forms/messages.ts";
import { questionsLeft, templateProblems, type Question } from "#lib/forms/types.ts";
import { isOpen, isWebsite, type Item, type Known, type Stage } from "#lib/projects.ts";
import { isOff, type Unsubscribed } from "#lib/unsubscribe.ts";
import { sendEmail } from "./email.ts";
import { record, refused, unsaved } from "./records.ts";
import { collecting, loadRecipient } from "./vault-store.ts";
import { createToken, hashToken, isLinkOpen, newExpiry, unsubscribeLink } from "./tokens.ts";

export const FORM_COLUMNS = `id, status, token_hash, expires_at, completed_at, created_at, questions,
	emailed_at, reminders, contact:contacts(id, name, phone, email, unsubscribed, email_failed), answers:form_answers(question_id, value, skipped)`;

export type FormRow = {
	id: string;
	status: RequestStatus;
	token_hash: string | null;
	expires_at: string | null;
	completed_at: string | null;
	created_at: string;
	questions: Question[];
	emailed_at: string | null;
	reminders: boolean;
	contact: {
		id: string;
		name: string;
		phone: string | null;
		email: string | null;
		unsubscribed: Unsubscribed;
		email_failed: EmailFailed;
	} | null;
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

// The project a new form is for, and who it goes to
async function prepare(supabase: SupabaseClient, project_id: string, contact_id: string) {
	const project = await supabase
		.from("projects")
		.select(
			`package, stage, known, client_id, items:project_items(id, key, status, waiting_on),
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
				items: Pick<Item, "id" | "key" | "status" | "waiting_on">[];
				client: { contacts: { id: string; name: string }[] };
			},
			{ merge: false }
		>();
	const problem = refused(project);
	if (problem) return { problem };
	const contact = project.data?.client.contacts.find((c) => c.id === contact_id);
	if (!project.data || !contact) return { problem: fail(404, { problem: GONE }) };
	if (!isOpen(project.data))
		return { problem: fail(400, { problem: "This project is paused or closed." }) };
	return { project: project.data, contact };
}

type Contact = { id: string; name: string };

// The first form: everything from the starting list that's still needed
export async function createForm(supabase: SupabaseClient, project_id: string, contact_id: string) {
	const { project, contact, problem } = await prepare(supabase, project_id, contact_id);
	if (problem) return problem;
	const questions = isWebsite(project.package) ? questionsToAsk(project.items, project.known) : [];
	if (!questions.length)
		return fail(400, { problem: "There's nothing left on the list to ask for." });
	return save(supabase, project_id, project.client_id, contact, "Getting started", questions);
}

export type Picks = ({ item: string; ask: string; answer: AnswerKind } & Extras)[];

// A short form for anything on the list the first form doesn't cover
export async function createFollowUp(
	supabase: SupabaseClient,
	project_id: string,
	contact_id: string,
	picks: Picks
) {
	const { project, contact, problem } = await prepare(supabase, project_id, contact_id);
	if (problem) return problem;
	if (picks.some((p) => p.answer === "login") && !(collecting && (await loadRecipient(supabase))))
		return fail(400, { problem: "Logins can't be asked for until the vault is set up." });
	const questions: Question[] = [];
	for (const { item, ask, answer, ...extras } of picks) {
		const found = project.items.find((i) => i.id === item);
		if (!found || !canAskFor(found, project.stage))
			return fail(400, { problem: "One of these can't be asked for any more. Refresh the page." });
		questions.push(...followUpQuestions(found.key, ask, answer, extras));
	}
	const title = "Follow-up";
	const [wrong] = templateProblems({ key: "follow-up", title, questions });
	if (wrong) return fail(400, { problem: wrong });
	return save(supabase, project_id, project.client_id, contact, title, questions);
}

async function save(
	supabase: SupabaseClient,
	project_id: string,
	client_id: string,
	contact: Contact,
	title: string,
	questions: Question[]
) {
	const id = randomUUID();
	const added = await supabase.from("form_requests").insert({
		id,
		project_id,
		contact_id: contact.id,
		title,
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

// What "Email it" sends, for the project page to show and emailForm to send
export function formEmail(
	form: Pick<FormView, "questions" | "answers" | "contact" | "link">,
	business: string,
	website: boolean,
	origin: string
): OutgoingEmail | null {
	if (!form.link || !form.contact) return null;
	const started = Object.keys(form.answers).length > 0;
	const message = {
		name: form.contact.name,
		business,
		ask: askToQuote(form.questions, form.answers),
		count: Math.max(1, questionsLeft(form.questions, form.answers)),
		url: form.link,
		website,
		started
	};
	return {
		...(started ? reminder(message) : invite(message)),
		website,
		unsubscribe: unsubscribeLink(form.contact.id, origin, FORM_LINK_SECRET),
		contact: form.contact.id
	};
}

// Emails the link in Jacob's words, which also starts the wait for reminders
export async function emailForm(
	supabase: SupabaseClient,
	project_id: string,
	id: string,
	words: { subject: string; body: string },
	origin: string
) {
	const found = await supabase
		.from("form_requests")
		.select(`${FORM_COLUMNS}, sent_at, project:projects(client_id, package, client:clients(name))`)
		.eq("id", id)
		.eq("project_id", project_id)
		.maybeSingle()
		.overrideTypes<
			FormRow & {
				sent_at: string;
				project: { client_id: string; package: string | null; client: { name: string } };
			},
			{ merge: false }
		>();
	const problem = refused(found);
	if (problem) return problem;
	if (!found.data) return fail(404, { problem: GONE });
	const { project, sent_at, ...row } = found.data;
	const form = viewForm(row, origin);
	const ready = formEmail(form, project.client.name, isWebsite(project.package), origin);
	if (!ready) return fail(400, { problem: GONE });
	const email = { ...ready, ...words };
	if (!form.contact?.email)
		return fail(400, { problem: "They have no email address. Add one on the client's page." });
	if (isOff(form.contact.unsubscribed, "questions"))
		return fail(400, {
			problem: "They've unsubscribed from new questions. Text it or copy the link instead."
		});
	const unreachable = describeFailed(form.contact.email_failed, form.contact.name);
	if (unreachable) return fail(400, { problem: unreachable });
	// Resend refuses a key it's seen with other words, so changing them after a problem makes a new one
	const version = hashToken(JSON.stringify(words)).slice(0, 16);
	const failed = await sendEmail(
		form.contact.email,
		email,
		`form/${id}/${Date.parse(sent_at)}/${version}`
	);
	if (failed) return fail(502, { problem: failed });
	const now = new Date().toISOString();
	const unrecorded = unsaved(
		await supabase
			.from("form_requests")
			.update({
				sent_at: now,
				emailed_at: now,
				reminders: true,
				reminders_sent: 0,
				expires_at: newExpiry()
			})
			.eq("id", id)
			.select("id")
	);
	if (unrecorded)
		return fail(500, { problem: "The email was sent, but reminders didn't turn on." });
	await record(supabase, {
		client_id: project.client_id,
		project_id,
		kind: "form_emailed",
		detail: { name: form.contact.name }
	});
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
