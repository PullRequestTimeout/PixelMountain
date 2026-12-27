// What someone holding a form link can do. They aren't signed in, so this uses the key that bypasses the
// database rules: every query here has to be limited to the form their link opens.
import { createClient } from "@supabase/supabase-js";
import { error } from "@sveltejs/kit";
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { answerSchema, EMAIL, passedOn, readAnswers, type AnswerRow } from "#lib/forms/answers.ts";
import { itemAfter, type RequestStatus } from "#lib/forms/progress.ts";
import {
	plainValues,
	visibleQuestions,
	type Answer,
	type PassOn,
	type Question
} from "#lib/forms/types.ts";
import { formatPhone } from "#lib/phone.ts";
import type { Item, Known } from "#lib/projects.ts";
import { announce } from "./notifications.ts";
import { notify } from "./push.ts";
import { pushKeys } from "./push-keys.ts";
import { must, record } from "./records.ts";
import { collecting, isSealed, KEEP_DAYS, loadRecipient } from "./vault-store.ts";
import { hashToken, isLinkOpen, isTokenShaped } from "./tokens.ts";

// Kept off event.locals, so no page can use it by accident
const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

type Form = {
	id: string;
	status: RequestStatus;
	expires_at: string | null;
	questions: Question[];
	project_id: string;
	contact: { name: string } | null;
	project: {
		client_id: string;
		name: string;
		package: string | null;
		known: Known;
		client: { name: string };
	};
	answers: AnswerRow[];
};

// Someone passing on question after question can't fill the project with them
const MAX_DRAFTS = 10;

function check({ error: problem }: { error: { code: string } | null }) {
	if (!problem) return;
	console.error("Saving a client's form failed:", problem.code);
	error(500, "That didn't save. Please try again.");
}

// The same answer whether a link is wrong, cancelled or out of date
export async function findForm(token: string): Promise<Form> {
	if (!isTokenShaped(token)) error(404, "This link isn't working");
	const form = must(
		await database
			.from("form_requests")
			.select(
				`id, status, expires_at, questions, project_id, contact:contacts(name),
				project:projects(client_id, name, package, known, client:clients(name)),
				answers:form_answers(question_id, value, skipped)`
			)
			.eq("token_hash", hashToken(token))
			.maybeSingle()
			.overrideTypes<Form, { merge: false }>()
	);
	if (form.status !== "done" && !isLinkOpen(form)) error(404, "This link isn't working");
	return form;
}

const question = (form: Form, id: string) =>
	form.questions.find((q) => q.id === id) ?? error(400, "Unknown question");

// What their browser needs to encrypt a login, or null if this form doesn't ask for one
export const recipientFor = async (form: Form) =>
	collecting && form.status !== "done" && form.questions.some((q) => q.type === "login")
		? loadRecipient(database)
		: null;

// Sending another replaces it. Clients never get back what they sent
export async function saveLogin(form: Form, id: string, sealed: string) {
	const q = question(form, id);
	if (!collecting || q.type !== "login" || !isSealed(sealed))
		error(400, "That login can't be saved");
	const now = new Date();
	check(
		await database.from("credentials").upsert(
			{
				project_id: form.project_id,
				request_id: form.id,
				question_id: q.id,
				label: q.ask,
				ciphertext: sealed,
				created_at: now.toISOString(),
				expires_at: new Date(now.getTime() + KEEP_DAYS * 86_400_000).toISOString()
			},
			{ onConflict: "request_id,question_id" }
		)
	);
	await store(form, q, { value: { sent: true }, skipped: false }, { sent: true });
	await record(database, {
		client_id: form.project.client_id,
		project_id: form.project_id,
		kind: "login_sent",
		detail: { name: form.contact?.name ?? "" }
	});
}

export async function saveAnswer(form: Form, id: string, given: unknown, skipped: boolean) {
	const q = question(form, id);
	const parsed = skipped ? null : answerSchema(q).safeParse(given);
	if (parsed && !parsed.success) error(400, "That answer doesn't look right");
	const answer = { value: parsed ? parsed.data : null, skipped } as Answer;
	await store(form, q, answer, answer.value);

	if (q.type !== "confirm" || q.id !== "details" || skipped) return;
	// Confirmed details are the ones to use from now on
	const confirmed = answer.value as Record<string, string>;
	const details = Object.fromEntries(
		Object.entries({ ...form.project.known.details, ...confirmed })
			.map(([key, value]) => [key, key === "phone" ? formatPhone(value) : value])
			.filter(([, value]) => value)
	);
	check(
		await database
			.from("projects")
			.update({ known: { ...form.project.known, details } })
			.eq("id", form.project_id)
	);
}

async function store(form: Form, q: Question, answer: Answer, value: unknown) {
	const now = new Date().toISOString();
	check(
		await database.from("form_answers").upsert(
			{
				request_id: form.id,
				question_id: q.id,
				value,
				skipped: answer.skipped,
				updated_at: now
			},
			{ onConflict: "request_id,question_id" }
		)
	);
	const item = await database
		.from("project_items")
		.select("id, status, waiting_on")
		.eq("project_id", form.project_id)
		.eq("key", q.id)
		.maybeSingle()
		.overrideTypes<Pick<Item, "id" | "status" | "waiting_on">, { merge: false }>();
	check(item);
	const change = item.data && itemAfter(q, answer, item.data);
	if (change) check(await database.from("project_items").update(change).eq("id", item.data!.id));
	check(
		await database
			.from("form_requests")
			.update({ status: "started" })
			.eq("id", form.id)
			.eq("status", "sent")
	);
	// Restarts the wait before a reminder
	check(
		await database.from("clients").update({ last_heard_at: now }).eq("id", form.project.client_id)
	);
}

// Leaves Jacob a form with just this question, to check and send himself
export async function passOn(form: Form, id: string, given: PassOn) {
	const q = question(form, id);
	const { client_id } = form.project;
	const name = given.name.trim();
	const phone = formatPhone(given.phone);
	const email = given.email.trim();
	if (!name || (!phone && !email) || (email && !EMAIL.test(email)))
		error(400, "Those details don't look right");

	const contacts = must(
		await database.from("contacts").select("id, name, phone, email").eq("client_id", client_id)
	);
	// Already there if they're a known contact, or this is a second try
	let contact_id: string | undefined = contacts.find(
		(c) =>
			c.name.toLowerCase() === name.toLowerCase() &&
			(phone ? c.phone === phone : c.email?.toLowerCase() === email.toLowerCase())
	)?.id;
	const drafts = must(
		await database
			.from("form_requests")
			.select("contact_id, questions")
			.eq("project_id", form.project_id)
			.eq("status", "draft")
			.overrideTypes<{ contact_id: string | null; questions: Question[] }[], { merge: false }>()
	);
	const waiting = drafts.some((d) => d.contact_id === contact_id && d.questions[0]?.id === q.id);
	if (!contact_id || !waiting) {
		if (drafts.length >= MAX_DRAFTS) error(429, "Too many questions have been passed on");
		if (!contact_id)
			contact_id = must(
				await database
					.from("contacts")
					.insert({ client_id, name, phone: phone || null, email: email || null })
					.select("id")
					.single()
			).id as string;
		check(
			await database.from("form_requests").insert({
				project_id: form.project_id,
				contact_id,
				title: "Passed on",
				// With anything that only follows from its answer
				questions: [
					{ ...q, when: undefined },
					...form.questions.filter((other) => other.when?.question === q.id)
				]
			})
		);
		await record(database, {
			client_id,
			project_id: form.project_id,
			kind: "form_passed_on",
			detail: { name, ask: q.ask }
		});
	}
	await store(form, q, { value: null, skipped: false, passedTo: name }, passedOn(name));
}

export async function finishForm(form: Form) {
	const answers = readAnswers(form.answers);
	if (visibleQuestions(form.questions, plainValues(answers)).some((q) => !answers[q.id]))
		error(400, "Some questions haven't been answered");
	const finished = await database
		.from("form_requests")
		.update({
			status: "done",
			completed_at: new Date().toISOString(),
			// Files they said they'd email get reminders of their own
			reminders_sent: 0
		})
		.eq("id", form.id)
		.in("status", ["sent", "started"])
		.select("id");
	check(finished);
	if (!finished.data?.length) return;
	const { client_id, client, name: project } = form.project;
	await record(database, {
		client_id,
		project_id: form.project_id,
		kind: "form_done",
		detail: { name: form.contact?.name ?? "" }
	});
	await announce(
		database,
		{
			key: `done:${form.id}`,
			client_id,
			title: `${form.contact?.name ?? client.name} finished the form`,
			body: `${client.name}, ${project}`,
			url: `/projects/${form.project_id}`
		},
		// The client is waiting for their thank you, so don't hold it up for long
		(notice) => notify(database, pushKeys, notice, { timeout: 3000 })
	);
}
