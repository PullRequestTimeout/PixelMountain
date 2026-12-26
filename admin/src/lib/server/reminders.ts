// Decides what should happen to an unanswered form. Pure, so every rule can be tested; the scheduled
// job does the sending.

export const TIME_ZONE = "America/Vancouver";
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
	sentAt: Date | null;
	remindersSent: number;
	lastReminderAt: Date | null;
	// From the client's record
	pausedUntil: Date | null;
	lastHeardAt: Date | null;
	lastAutoMessageAt: Date | null;
};

export type ReminderAction = "wait" | "remind" | "hand_over";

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

export function nextAction(state: ReminderState, now: Date): ReminderAction {
	if (!["sent", "started"].includes(state.status) || !state.sentAt) return "wait";
	if (state.pausedUntil && state.pausedUntil > now) return "wait";
	if (!inBusinessHours(now)) return "wait";

	// Hearing from them restarts the wait, so a reminder never lands just after a reply
	const since = Math.max(
		state.sentAt.getTime(),
		state.lastReminderAt?.getTime() ?? 0,
		state.lastHeardAt?.getTime() ?? 0
	);
	const waited = now.getTime() - since;

	if (state.remindersSent >= WAITS.length) return waited >= HAND_OVER ? "hand_over" : "wait";
	if (waited < WAITS[state.remindersSent]) return "wait";
	if (state.lastAutoMessageAt && now.getTime() - state.lastAutoMessageAt.getTime() < MESSAGE_GAP)
		return "wait";
	return "remind";
}

// Recorded in `jobs` before sending. A second run fails on the duplicate key and sends nothing
export const jobKey = (requestId: string, action: ReminderAction, remindersSent: number) =>
	`${action}:${requestId}:${remindersSent}`;
