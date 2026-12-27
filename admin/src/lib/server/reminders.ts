// Decides when Jacob should be asked about an unanswered form. Pure, so every rule can be tested;
// reminder-forms.ts does the loading and sending. Nothing goes to a client until he says yes.

import { isOpen, type Stage } from "#lib/projects.ts";
import { TIME_ZONE } from "#lib/time.ts";

const OPENS = 9;
const CLOSES = 17;
const DAY = 86_400_000;
// First reminder 3 days after sending, the second 4 days after that
const WAITS = [3 * DAY, 4 * DAY];
// Then this long before Jacob is asked to step in
const HAND_OVER = 4 * DAY;
// Shared by reminders, check-ins and reports
export const MESSAGE_GAP = 3 * DAY;

export type ReminderState = {
	status: string;
	stage: Stage;
	// Only for forms that were emailed, until he stops them
	reminders: boolean;
	// They've turned reminders off, so he's told they haven't answered instead
	unsubscribed: boolean;
	// Whether anything the form asked for is still to come. On a finished form, that's files they
	// said they'd email
	waiting: boolean;
	sentAt: Date | null;
	completedAt: Date | null;
	remindersSent: number;
	lastReminderAt: Date | null;
	snoozedAt: Date | null;
	approvedAt: Date | null;
	// From the client's record
	pausedUntil: Date | null;
	lastHeardAt: Date | null;
	lastAutoMessageAt: Date | null;
};

export type Due = { action: "remind" | "hand_over"; at: Date };

export function inBusinessHours(now: Date): boolean {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: TIME_ZONE,
		weekday: "short",
		hour: "numeric",
		hourCycle: "h23"
	}).formatToParts(now);
	const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
	const hour = Number(get("hour"));
	return !["Sat", "Sun"].includes(get("weekday")) && hour >= OPENS && hour < CLOSES;
}

// What comes next and when, or null if nothing does
export function nextDue(state: ReminderState): Due | null {
	if (!state.reminders || !state.waiting || !state.sentAt || !isOpen(state)) return null;
	if (!["sent", "started", "done"].includes(state.status)) return null;
	const time = (date: Date | null) => date?.getTime() ?? 0;
	// Hearing from them restarts the wait, so a reminder never lands just after a reply
	const since = Math.max(
		time(state.sentAt),
		time(state.completedAt),
		time(state.lastReminderAt),
		time(state.lastHeardAt),
		time(state.snoozedAt)
	);
	const paused = time(state.pausedUntil);
	if (state.unsubscribed || state.remindersSent >= WAITS.length)
		return { action: "hand_over", at: new Date(Math.max(since + HAND_OVER, paused)) };
	const gap = state.lastAutoMessageAt ? time(state.lastAutoMessageAt) + MESSAGE_GAP : 0;
	return {
		action: "remind",
		at: new Date(Math.max(since + WAITS[state.remindersSent], gap, paused))
	};
}

export const isDue = (due: Due | null, now: Date): due is Due => !!due && due.at <= now;

// A yes from before the wait restarted doesn't count for the next reminder
export const isApproved = (due: Due, state: Pick<ReminderState, "approvedAt">) =>
	due.action === "remind" && !!state.approvedAt && state.approvedAt >= due.at;

// Recorded in `jobs`, so each one is only asked about once. Restarting the wait changes the time
export const askKey = (formId: string, due: Due) =>
	`ask:${due.action}:${formId}:${due.at.getTime()}`;
