// Loads forms that may need a reminder, asks Jacob about them, and sends the ones he approves. Takes
// what it needs as arguments, so the tests can run it on any day.
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAnswers, type AnswerRow } from "#lib/forms/answers.ts";
import {
	askToQuote,
	filesReminder,
	reminder,
	secondReminder,
	type OutgoingEmail
} from "#lib/forms/messages.ts";
import { isByEmail, type RequestStatus } from "#lib/forms/progress.ts";
import { questionsLeft, type Question } from "#lib/forms/types.ts";
import { describeFailed, type EmailFailed } from "#lib/email-problems.ts";
import { isWebsite, type Stage } from "#lib/projects.ts";
import { isOff, type Unsubscribed } from "#lib/unsubscribe.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { record } from "./records.ts";
import { askKey, inBusinessHours, isApproved, isDue, nextDue } from "./reminders.ts";
import { createToken, hashToken, newExpiry, unsubscribeLink } from "./tokens.ts";

const COLUMNS = `id, status, reminders, questions, token_hash, sent_at, completed_at, expires_at,
	reminders_sent, last_reminder_at, reminder_approved_at, reminder_snoozed_at,
	contact:contacts(id, name, email, phone, unsubscribed, email_failed), answers:form_answers(question_id, value, skipped),
	project:projects(id, name, stage, package, client_id,
		client:clients(name, reminders_paused_until, last_heard_at, last_auto_message_at),
		items:project_items(id, key, label, status, request_id))`;

type Row = {
	id: string;
	status: RequestStatus;
	reminders: boolean;
	questions: Question[];
	token_hash: string | null;
	sent_at: string | null;
	completed_at: string | null;
	expires_at: string | null;
	reminders_sent: number;
	last_reminder_at: string | null;
	reminder_approved_at: string | null;
	reminder_snoozed_at: string | null;
	contact: {
		id: string;
		name: string;
		email: string | null;
		phone: string | null;
		unsubscribed: Unsubscribed;
		email_failed: EmailFailed;
	} | null;
	answers: AnswerRow[];
	project: {
		id: string;
		name: string;
		stage: Stage;
		package: string | null;
		client_id: string;
		client: {
			name: string;
			reminders_paused_until: string | null;
			last_heard_at: string | null;
			last_auto_message_at: string | null;
		};
		items: { id: string; key: string; label: string; status: string; request_id: string | null }[];
	};
};

const date = (iso: string | null) => (iso ? new Date(iso) : null);

function view(row: Row) {
	const { project } = row;
	const { client } = project;
	const answers = readAnswers(row.answers);
	const items = project.items.filter(
		(i) =>
			i.request_id === row.id &&
			i.status === "asked" &&
			(row.status !== "done" || (answers[i.key] && isByEmail(answers[i.key])))
	);
	const state = {
		status: row.status,
		stage: project.stage,
		reminders: row.reminders,
		unsubscribed: !!row.contact && isOff(row.contact.unsubscribed, "reminders"),
		waiting: items.length > 0,
		sentAt: date(row.sent_at),
		completedAt: date(row.completed_at),
		remindersSent: row.reminders_sent,
		lastReminderAt: date(row.last_reminder_at),
		snoozedAt: date(row.reminder_snoozed_at),
		approvedAt: date(row.reminder_approved_at),
		pausedUntil: date(client.reminders_paused_until),
		lastHeardAt: date(client.last_heard_at),
		lastAutoMessageAt: date(client.last_auto_message_at)
	};
	return { row, answers, items, state, due: nextDue(state) };
}
export type ReminderForm = ReturnType<typeof view>;

type Failed = { problem: string };
const DATABASE = "Couldn't reach the database. Please try again.";

export async function loadReminders(database: SupabaseClient): Promise<ReminderForm[] | null> {
	const { data, error } = await database
		.from("form_requests")
		.select(COLUMNS)
		.eq("reminders", true)
		.in("status", ["sent", "started", "done"])
		.overrideTypes<Row[], { merge: false }>();
	if (error) console.error("Couldn't load reminders:", error.code);
	return data?.map(view) ?? null;
}

export async function loadReminder(
	database: SupabaseClient,
	id: string
): Promise<ReminderForm | null | Failed> {
	const { data, error } = await database
		.from("form_requests")
		.select(COLUMNS)
		.eq("id", id)
		.maybeSingle()
		.overrideTypes<Row, { merge: false }>();
	if (error) {
		console.error("Couldn't load a reminder:", error.code);
		return { problem: DATABASE };
	}
	return data && view(data);
}

// The email this reminder would send, or why it can't be sent
export function draft(
	{ row, answers, items, state }: ReminderForm,
	origin: string,
	secret: string
): { to: string; email: OutgoingEmail } | Failed {
	const { contact } = row;
	if (!contact?.email)
		return { problem: "They have no email address. Add one on the client's page." };
	const unreachable = describeFailed(contact.email_failed, contact.name);
	if (unreachable) return { problem: unreachable };
	const { name, email: to } = contact;
	const website = isWebsite(row.project.package);
	const footer = {
		website,
		unsubscribe: unsubscribeLink(contact.id, origin, secret),
		contact: contact.id
	};
	if (row.status === "done")
		return { to, email: { ...filesReminder({ name, items: items.map((i) => i.key) }), ...footer } };
	const token = createToken(row.id, secret);
	if (hashToken(token) !== row.token_hash)
		return { problem: "This form's link can't be shown again. Cancel it and make a new one." };
	const count = Math.max(1, questionsLeft(row.questions, answers));
	const started = Object.keys(answers).length > 0;
	const message = {
		name,
		business: row.project.client.name,
		ask: askToQuote(row.questions, answers),
		count,
		started,
		website,
		url: `${origin}/f/${token}`
	};
	const words = state.remindersSent ? secondReminder(message) : reminder(message);
	return { to, email: { ...words, ...footer } };
}

export type Sending = {
	origin: string;
	secret: string;
	send: (to: string, email: OutgoingEmail, key: string) => Promise<string | null>;
};

// Returns what went wrong, or null
export async function sendReminder(
	database: SupabaseClient,
	form: ReminderForm,
	now: Date,
	{ origin, secret, send }: Sending
): Promise<string | null> {
	const { row } = form;
	if (form.state.unsubscribed) return "They've unsubscribed from reminders.";
	const message = draft(form, origin, secret);
	if ("problem" in message) return message.problem;

	// Recorded first, and only if nothing else has: two at once can't both send it
	const claimed = await database
		.from("form_requests")
		.update({
			reminders_sent: row.reminders_sent + 1,
			last_reminder_at: now.toISOString(),
			reminder_approved_at: null,
			// The link in it has to work
			...(row.status !== "done" && { expires_at: newExpiry(now) })
		})
		.eq("id", row.id)
		.eq("status", row.status)
		.eq("reminders_sent", row.reminders_sent)
		.select("id");
	if (claimed.error) return DATABASE;
	if (!claimed.data.length) return "This has changed. Refresh the page.";

	const key = `reminder/${row.id}/${row.status === "done" ? "files" : "form"}/${row.reminders_sent}`;
	const problem = await send(message.to, message.email, key);
	if (problem) {
		await database
			.from("form_requests")
			.update({
				reminders_sent: row.reminders_sent,
				last_reminder_at: row.last_reminder_at,
				reminder_approved_at: row.reminder_approved_at,
				expires_at: row.expires_at
			})
			.eq("id", row.id);
		return problem;
	}
	const { client_id, id: project_id } = row.project;
	const { error } = await database
		.from("clients")
		.update({ last_auto_message_at: now.toISOString() })
		.eq("id", client_id);
	if (error) console.error("Couldn't record when a client was last emailed:", error.code);
	await record(database, {
		client_id,
		project_id,
		kind: "reminder_sent",
		detail: { name: row.contact!.name }
	});
	return null;
}

export const waitingFor = ({ items }: Pick<ReminderForm, "items">) =>
	items.length > 3
		? `${items.length} things`
		: new Intl.ListFormat("en-CA").format(items.map((i) => i.label));

function notice(form: ReminderForm, action: "remind" | "hand_over"): Notice {
	const { row } = form;
	const name = row.contact?.name ?? row.project.client.name;
	const url = `/reminders/${row.id}`;
	return action === "remind"
		? {
				title: `Still waiting on ${name}?`,
				body: `${waitingFor(form)} for ${row.project.client.name}. Tap to check, then send a reminder.`,
				url
			}
		: {
				title: `${name} hasn't answered`,
				body: `${form.state.unsubscribed ? "They've unsubscribed from reminders" : "Two reminders sent"} for ${row.project.client.name}. Tap to choose what's next.`,
				url
			};
}

// Sends what's been approved, and asks Jacob about the rest. Safe to run twice
export async function hourlyCheck(
	database: SupabaseClient,
	now: Date,
	options: Sending & { notify: (notice: Notice) => Promise<number> }
) {
	const done = { sent: 0, asked: 0, failed: 0 };
	if (!inBusinessHours(now)) return done;
	const forms = await loadReminders(database);
	if (!forms) return { ...done, failed: 1 };
	// Clients already sent one in this run, who then have to be left alone
	const written = new Set<string>();
	for (const form of forms) {
		const { due, state, row } = form;
		if (!isDue(due, now)) continue;
		if (due.action === "remind" && written.has(row.project.client_id)) continue;
		if (isApproved(due, state)) {
			const problem = await sendReminder(database, form, now, options);
			if (problem) done.failed++;
			else {
				done.sent++;
				written.add(row.project.client_id);
			}
			continue;
		}
		const key = askKey(row.id, due);
		const { error } = await database.from("jobs").insert({ key });
		// Already asked
		if (error?.code === "23505") continue;
		if (error) {
			console.error("Couldn't record a notification:", error.code);
			done.failed++;
			continue;
		}
		const reached = await announce(
			database,
			{ key, client_id: row.project.client_id, ...notice(form, due.action) },
			options.notify
		);
		if (reached) done.asked++;
		// No device got it, so try again next time. It's only listed once
		else await database.from("jobs").delete().eq("key", key);
	}
	return done;
}
