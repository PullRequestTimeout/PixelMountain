// Check-ins and other emails that aren't about a form: suggests them, and sends the ones Jacob approves.
// Takes what it needs as arguments, so the tests can run it on any day.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describeFailed, type EmailFailed } from "#lib/email-problems.ts";
import type { OutgoingEmail } from "#lib/forms/messages.ts";
import { countWaiting, isWebsite, type Item, type Stage } from "#lib/projects.ts";
import type { Report } from "#lib/sites.ts";
import { fill, TEMPLATES, unfinished, type TemplateKey, type Words } from "#lib/templates.ts";
import { isOff, type EmailKind, type Unsubscribed } from "#lib/unsubscribe.ts";
import { suggest, type MessageKind } from "./check-ins.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { record } from "./records.ts";
import type { Sending } from "./reminder-forms.ts";
import { inBusinessHours } from "./reminders.ts";
import { reportLink, unsubscribeLink } from "./tokens.ts";

type Failed = { problem: string };
const DATABASE = "Couldn't reach the database. Please try again.";
export const CHANGED = "This has changed. Refresh the page.";

export const TITLES: Record<MessageKind, (business: string) => string> = {
	check_in: (business) => `Check in with ${business}?`,
	launched: (business) => `Ask ${business} how their website is going?`,
	testimonial: (business) => `Ask ${business} for a testimonial?`,
	rebook: (business) => `Offer ${business} another shoot?`,
	report: (business) => `Send ${business} their monthly report?`
};
// Which of the unsubscribe page's choices turns it off
const OFF: Record<MessageKind, EmailKind> = {
	check_in: "updates",
	launched: "updates",
	testimonial: "follow_ups",
	rebook: "follow_ups",
	report: "updates"
};

// Jacob's own words where he's changed them
export async function loadWords(
	database: SupabaseClient,
	key: TemplateKey
): Promise<Words | Failed> {
	const { data, error } = await database
		.from("email_templates")
		.select("subject, body")
		.eq("key", key)
		.maybeSingle();
	if (!error) return data ?? TEMPLATES[key];
	console.error("Couldn't load a template:", error.code);
	return { problem: DATABASE };
}

type Contact = {
	id: string;
	name: string;
	email: string | null;
	phone: string | null;
	is_main: boolean;
	unsubscribed: Unsubscribed;
	email_failed: EmailFailed;
};
type Project = {
	id: string;
	name: string;
	stage: Stage;
	package: string | null;
	launch_on: string | null;
	created_at: string;
	finished_at: string | null;
	client_id: string;
	client: {
		name: string;
		last_heard_at: string | null;
		last_contacted_at: string | null;
		last_auto_message_at: string | null;
		reminders_paused_until: string | null;
		contacts: Contact[];
	};
	items: Pick<Item, "status" | "waiting_on">[];
	forms: { sent_at: string | null }[];
	messages: { kind: string; done_at: string | null }[];
};

const date = (iso: string | null) => (iso ? new Date(iso) : null);

const suggestFor = (project: Project, now: Date) =>
	suggest(
		{
			id: project.id,
			stage: project.stage,
			package: project.package,
			createdAt: new Date(project.created_at),
			finishedAt: date(project.finished_at),
			launchOn: project.launch_on,
			touches: [
				project.client.last_heard_at,
				project.client.last_contacted_at,
				project.client.last_auto_message_at,
				...project.forms.map((f) => f.sent_at)
			].map(date),
			lastAutoMessageAt: date(project.client.last_auto_message_at),
			pausedUntil: date(project.client.reminders_paused_until),
			past: project.messages.flatMap((m) =>
				m.done_at ? { kind: m.kind, at: new Date(m.done_at) } : []
			)
		},
		now
	);

const canReach = (contact: Contact | undefined, kind: MessageKind) =>
	!!contact && !isOff(contact.unsubscribed, OFF[kind]) && !!(contact.email || contact.phone);

// Suggests what's due, and takes back what isn't any more: they've been in touch, or the project has
// moved on. Safe to run twice
export async function suggestMessages(
	database: SupabaseClient,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<{ suggested: number; failed: number }> {
	const done = { suggested: 0, failed: 0 };
	const [projects, waiting] = await Promise.all([
		database
			.from("projects")
			.select(
				`id, name, stage, package, launch_on, created_at, finished_at, client_id,
				client:clients(name, last_heard_at, last_contacted_at, last_auto_message_at, reminders_paused_until,
					contacts(id, name, email, phone, is_main, unsubscribed, email_failed)),
				items:project_items(status, waiting_on), forms:form_requests(sent_at),
				messages(kind, done_at)`
			)
			.in("stage", ["building", "review", "live", "managed", "closed"])
			.order("created_at")
			.overrideTypes<Project[], { merge: false }>(),
		database
			.from("messages")
			.select("id, key, client_id, project_id")
			.in("status", ["draft", "approved"])
			.overrideTypes<
				{ id: string; key: string; client_id: string | null; project_id: string | null }[],
				{ merge: false }
			>()
	]);
	const problem = projects.error ?? waiting.error;
	if (problem) {
		console.error("Couldn't load check-ins:", problem.code);
		return { ...done, failed: 1 };
	}

	const due = projects.data!.flatMap((project) => {
		const suggestion = suggestFor(project, now);
		const contact = project.client.contacts.find((c) => c.is_main);
		return suggestion && contact && canReach(contact, suggestion.kind)
			? { project, contact, suggestion }
			: [];
	});
	// Clients with one to look at already, so there's never more than one at a time
	const busy = new Set<string>();
	for (const { id, key, client_id, project_id } of waiting.data!) {
		// Outreach and reports aren't suggested here
		if (!client_id || !project_id) continue;
		if (due.some((d) => d.suggestion.key === key)) busy.add(client_id);
		else if (!(await withdraw(database, id))) done.failed++;
	}

	for (const { project, contact, suggestion } of due) {
		if (busy.has(project.client_id)) continue;
		const { kind, key } = suggestion;
		const template =
			kind === "check_in" && countWaiting(project, "client") ? "check_in_waiting" : kind;
		const words = await loadWords(database, template);
		if ("problem" in words) {
			done.failed++;
			continue;
		}
		const { name: business } = project.client;
		const { data, error } = await database
			.from("messages")
			.insert({
				kind,
				key,
				client_id: project.client_id,
				project_id: project.id,
				contact_id: contact.id,
				...fill(words, { name: contact.name, business, package: project.package })
			})
			.select("id")
			.single();
		// Suggested by another run at the same time
		if (error?.code === "23505") continue;
		if (error) {
			console.error("Couldn't suggest a check-in:", error.code);
			done.failed++;
			continue;
		}
		busy.add(project.client_id);
		done.suggested++;
		await announce(
			database,
			{
				key: `message:${data.id}`,
				client_id: project.client_id,
				title: TITLES[kind](business),
				body: "It's written. Tap to check it, then send or skip it.",
				url: `/messages/${data.id}`
			},
			push
		);
	}
	return done;
}

async function withdraw(database: SupabaseClient, id: string): Promise<boolean> {
	const { error } = await database
		.from("messages")
		.delete()
		.eq("id", id)
		.in("status", ["draft", "approved"]);
	if (error) {
		console.error("Couldn't take back a check-in:", error.code);
		return false;
	}
	await database.from("notifications").delete().eq("url", `/messages/${id}`);
	return true;
}

type Row = Words & {
	id: string;
	kind: MessageKind;
	status: "draft" | "approved" | "sent" | "skipped";
	client_id: string;
	project_id: string | null;
	report_id: string | null;
	done_at: string | null;
	client: { name: string };
	project: { id: string; name: string; package: string | null; stage: Stage } | null;
	contact: Omit<Contact, "is_main"> | null;
	report: { content: Report } | null;
};
export type ClientMessage = Row;

const COLUMNS = `id, kind, status, subject, body, client_id, project_id, report_id, done_at, client:clients(name),
	project:projects(id, name, package, stage),
	contact:contacts(id, name, email, phone, unsubscribed, email_failed), report:reports(content)`;

// The ones for clients. Outreach is on each lead's own page
export async function loadMessage(
	database: SupabaseClient,
	id: string
): Promise<ClientMessage | null | Failed> {
	const { data, error } = await database
		.from("messages")
		.select(COLUMNS)
		.eq("id", id)
		.maybeSingle()
		.overrideTypes<Row, { merge: false }>();
	if (error) {
		console.error("Couldn't load a message:", error.code);
		return { problem: DATABASE };
	}
	return data?.client_id ? data : null;
}

export async function loadWaiting(database: SupabaseClient, status: "draft" | "approved") {
	const { data, error } = await database
		.from("messages")
		.select(COLUMNS)
		.eq("status", status)
		.order("created_at")
		.overrideTypes<Row[], { merge: false }>();
	if (error) console.error("Couldn't load messages:", error.code);
	return data?.filter((m) => m.client_id) ?? null;
}

export const messageTitle = (message: Pick<Row, "kind" | "client">) =>
	TITLES[message.kind](message.client.name);

// Why it can't be emailed, or null
export function messageProblem({ kind, contact }: Row): string | null {
	if (!contact?.email) return "They have no email address. Add one on the client's page.";
	if (isOff(contact.unsubscribed, OFF[kind]))
		return "They've unsubscribed from these emails. You can still text or call.";
	return describeFailed(contact.email_failed, contact.name);
}

export function messageEmail(
	{ kind, contact, project, report_id, ...words }: Row,
	origin: string,
	secret: string
): OutgoingEmail | null {
	if (!contact) return null;
	return {
		subject: words.subject,
		body: words.body,
		...(report_id && { button: "See the report", url: reportLink(report_id, origin, secret) }),
		website: kind === "report" || isWebsite(project?.package ?? null),
		work: kind === "check_in" ? "doing" : kind === "report" ? "ongoing" : "done",
		unsubscribe: unsubscribeLink(contact.id, origin, secret),
		contact: contact.id
	};
}

// Returns what went wrong, or null. Without `send`, it only records that he sent it another way
export async function finishMessage(
	database: SupabaseClient,
	message: Row,
	now: Date,
	how: Sending | "texted" | "skipped"
): Promise<string | null> {
	const email = typeof how === "object" ? messageEmail(message, how.origin, how.secret) : null;
	if (typeof how === "object") {
		const problem = messageProblem(message);
		if (problem || !email) return problem ?? CHANGED;
		const blank = unfinished(message);
		if (blank) return `Fill in ${blank} first.`;
	}
	// Recorded first, and only if nothing else has: two at once can't both send it
	const claimed = await database
		.from("messages")
		.update({
			status: how === "skipped" ? "skipped" : "sent",
			subject: message.subject,
			body: message.body,
			done_at: now.toISOString()
		})
		.eq("id", message.id)
		.in("status", ["draft", "approved"])
		.select("id");
	if (claimed.error) return DATABASE;
	if (!claimed.data.length) return CHANGED;
	if (how === "skipped") return null;

	const { client_id, project_id } = message;
	if (typeof how === "object") {
		const problem = await how.send(message.contact!.email!, email!, `message/${message.id}`);
		if (problem) {
			await database
				.from("messages")
				.update({ status: message.status, done_at: null })
				.eq("id", message.id);
			return problem;
		}
	}
	const { error } = await database
		.from("clients")
		.update({ last_auto_message_at: now.toISOString() })
		.eq("id", client_id);
	if (error) console.error("Couldn't record when a client was last written to:", error.code);
	await record(database, {
		client_id,
		...(project_id && { project_id }),
		kind: "message_sent",
		detail: { name: message.contact?.name ?? "", what: message.kind }
	});
	return null;
}

// Part of the hourly check: takes back what's out of date, then sends what he said yes to
export async function messageCheck(
	database: SupabaseClient,
	now: Date,
	options: Sending & { notify: (notice: Notice) => Promise<number> }
) {
	const done = { suggested: 0, sent: 0, failed: 0 };
	if (!inBusinessHours(now)) return done;
	const { suggested, failed } = await suggestMessages(database, now, options.notify);
	const approved = await loadWaiting(database, "approved");
	if (!approved) return { suggested, sent: 0, failed: failed + 1 };
	let [sent, unsent] = [0, 0];
	for (const message of approved)
		if (await finishMessage(database, message, now, options)) unsent++;
		else sent++;
	return { suggested, sent, failed: failed + unsent };
}
