// What a project is made of, and the rules for what's outstanding. Pure, and safe in the browser.
import { TIME_ZONE } from "#lib/time.ts";

export const STAGES = {
	intake: "Intake",
	building: "Building",
	review: "Review",
	launching: "Launching",
	live: "Live",
	managed: "Management",
	paused: "Paused",
	closed: "Closed"
} as const;
export type Stage = keyof typeof STAGES;

export const STATUSES = {
	needed: "Needed",
	asked: "Asked",
	received: "Received",
	stand_in: "Stand-in",
	done: "Done",
	not_needed: "Not needed"
} as const;
export type Status = keyof typeof STATUSES;

export const PRIORITIES = {
	start: "Needed to start",
	launch: "Needed to launch",
	nice: "Nice to have"
} as const;
export type Priority = keyof typeof PRIORITIES;
// The same three, for a site that's already up
const UPDATES: Record<Priority, string> = {
	start: "Urgent",
	launch: "Needed",
	nice: "Nice to have"
};
export const prioritiesFor = (project: { stage: Stage }) =>
	isLaunched(project) ? UPDATES : PRIORITIES;

export const WAITING = { client: "Client", me: "Me" } as const;
export type Waiting = keyof typeof WAITING;

// The names match the public site's src/lib/content/packages.ts
export const PACKAGES = {
	essential: "Essential",
	pro: "Pro",
	elite: "Elite",
	ecommerce: "eCommerce",
	website: "Other website",
	weddings: "Weddings & events",
	"website-photos": "Website photography",
	other: "Something else"
} as const;
export type Package = keyof typeof PACKAGES;
const WEBSITES: string[] = ["essential", "pro", "elite", "ecommerce", "website"];
export const isWebsite = (chosen: string | null) => !!chosen && WEBSITES.includes(chosen);

// The keys are the ones suggestedPages uses in forms/website-intake.ts
export const BUSINESSES = {
	trades: "Trades",
	wellness: "Health and wellness",
	food: "Food and drink",
	shop: "Shop",
	other: "Something else"
} as const;

export const keysOf = <T extends object>(labels: T) =>
	Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]];

export type Item = {
	id: string;
	key: string;
	label: string;
	priority: Priority;
	status: Status;
	waiting_on: Waiting;
	due_on: string | null;
};
export type NewItem = Pick<Item, "key" | "label" | "priority" | "waiting_on">;

const item = (
	key: string,
	label: string,
	priority: Priority,
	waiting_on: Waiting = "client"
): NewItem => ({ key, label, priority, waiting_on });

// Keys that match a question in the website intake are the ones its answers will fill in
const WEBSITE_ITEMS = [
	item("details", "Business details", "start"),
	item("goal", "What people should do on the site", "start"),
	item("pages", "Which pages they want", "start"),
	item("services", "What they offer", "start"),
	item("logo", "Logo", "start"),
	item("photos", "Photos", "launch"),
	item("domain", "Current website and domain", "launch"),
	item("text", "Page text", "launch", "me"),
	item("approval", "Final approval", "launch"),
	item("deadline", "Date they need it by", "nice")
];

// Nothing for a site that's already launched
export const startingItems = (chosen: string | null, stage: Stage = "intake"): NewItem[] =>
	isWebsite(chosen) && isActive({ stage }) ? WEBSITE_ITEMS : [];

// Checklist order first, then the ones Jacob added
export function sortItems<T extends Pick<Item, "key" | "label">>(items: T[]): T[] {
	const place = ({ key }: T) => {
		const index = WEBSITE_ITEMS.findIndex((i) => i.key === key);
		return index < 0 ? WEBSITE_ITEMS.length : index;
	};
	return items.toSorted((a, b) => place(a) - place(b) || a.label.localeCompare(b.label));
}

// A stand-in still counts, because it has to be approved or replaced before launch
export const isOutstanding = ({ status }: Pick<Item, "status">) =>
	status !== "done" && status !== "not_needed";

// Asking puts it with the client, and receiving it puts it with Jacob
export function waitingAfter(status: Status, current: Waiting): Waiting {
	if (status === "asked") return "client";
	return status === "received" ? "me" : current;
}

export const ACTIVE: Stage[] = ["intake", "building", "review", "launching"];
export const isActive = ({ stage }: { stage: Stage }) => ACTIVE.includes(stage);
export const LAUNCHED: Stage[] = ["live", "managed"];
export const isLaunched = ({ stage }: { stage: Stage }) => LAUNCHED.includes(stage);
// Clients can be asked for things at any stage but these two
export const isOpen = ({ stage }: { stage: Stage }) => stage !== "paused" && stage !== "closed";

// When it was finished, if a change of stage says so. Moving a live site to management keeps the first date
export function finishedAfter(from: Stage, to: Stage, now = new Date()) {
	if (isActive({ stage: to })) return { finished_at: null };
	return isActive({ stage: from }) && to !== "paused" ? { finished_at: now.toISOString() } : {};
}

type Counted = {
	stage: Stage;
	launch_on: string | null;
	items: Pick<Item, "status" | "waiting_on" | "due_on">[];
};

export const countWaiting = (
	{ items }: { items: Pick<Item, "status" | "waiting_on">[] },
	on: Waiting
) => items.filter((i) => isOutstanding(i) && i.waiting_on === on).length;

export type Task = Omit<Item, "key">;
const LATER = "9999";
const byDue = (a: Pick<Item, "due_on">, b: Pick<Item, "due_on">) =>
	(a.due_on ?? LATER).localeCompare(b.due_on ?? LATER);

// What one side still has to do, soonest first, then by priority
export function tasksFor<T extends Pick<Item, "status" | "waiting_on" | "due_on" | "priority">>(
	items: T[],
	on: Waiting
): T[] {
	const rank = keysOf(PRIORITIES);
	return items
		.filter((i) => isOutstanding(i) && i.waiting_on === on)
		.toSorted((a, b) => byDue(a, b) || rank.indexOf(a.priority) - rank.indexOf(b.priority));
}

// Everything due in the next 7 days or already late, whichever project it's on
export const DUE_DAYS = 7;
export function dueSoon<T extends Counted>(projects: T[], now: Date) {
	return projects
		.flatMap((project) => project.items.map((item: T["items"][number]) => ({ project, item })))
		.filter(
			({ item }) => isOutstanding(item) && item.due_on && daysUntil(item.due_on, now) <= DUE_DAYS
		)
		.toSorted((a, b) => byDue(a.item, b.item));
}

// A project waiting on both is in both lists. With nothing outstanding, the next move is Jacob's,
// except on a launched site, which only shows while it has updates to do. The soonest date comes first,
// whether it's a launch or something due
export function groupForToday<T extends Counted>(projects: T[]) {
	const active = projects.filter(isActive).toSorted(byLaunch);
	// Projects with no dates keep this order
	const all = [...active, ...projects.filter(isLaunched)];
	const soonest = (p: T, on: Waiting) =>
		[
			(isActive(p) && p.launch_on) || LATER,
			...p.items
				.filter((i) => isOutstanding(i) && i.waiting_on === on)
				.map((i) => i.due_on ?? LATER)
		].sort()[0];
	const sorted = (list: T[], on: Waiting) =>
		list.toSorted((a, b) => soonest(a, on).localeCompare(soonest(b, on)));
	return {
		me: sorted(
			all.filter((p) => countWaiting(p, "me") || (isActive(p) && !p.items.some(isOutstanding))),
			"me"
		),
		client: sorted(
			all.filter((p) => countWaiting(p, "client")),
			"client"
		),
		launches: active.filter((p) => p.launch_on)
	};
}

// Soonest first, and those without a date last
function byLaunch(a: Counted, b: Counted) {
	return (a.launch_on ?? LATER).localeCompare(b.launch_on ?? LATER);
}

// What's already known about the business. It prefills the client's form
export type Known = {
	details?: Record<string, string>;
	business?: string;
	services?: string[];
	domain?: DomainRecord;
};

// From public records, the last time Jacob looked it up. Blank where nothing was found
export type DomainRecord = {
	name: string;
	registrar: string;
	expires: string;
	dns: string;
	email: string;
	checked: string;
};

export type Activity = {
	id: number;
	kind: string;
	detail: Record<string, string>;
	created_at: string;
};

const MESSAGES: Record<string, string> = {
	check_in: "Check-in",
	launched: "Question about their launch",
	testimonial: "Testimonial request",
	rebook: "Rebooking offer",
	report: "Monthly report"
};

const label = (labels: Record<string, string>, key: string) => labels[key] ?? key;

export function describeActivity({ kind, detail }: Pick<Activity, "kind" | "detail">): string {
	const who = detail.name || "someone";
	switch (kind) {
		case "client_added":
			return "Client added";
		case "project_added":
			return "Project added";
		case "heard_from":
			return "Heard from them";
		case "stage":
			return `Moved to ${label(STAGES, detail.to)}`;
		case "launch_date":
			return detail.to ? `Launch date set to ${formatDay(detail.to)}` : "Launch date removed";
		case "item_status":
			return `${detail.label}: ${label(STATUSES, detail.to).toLowerCase()}`;
		case "item_added":
			return `Added to the list: ${detail.label}`;
		case "item_removed":
			return `Removed from the list: ${detail.label}`;
		case "form_sent":
			return `Form link made for ${who}`;
		case "form_emailed":
			return `Form emailed to ${who}`;
		case "reminder_sent":
			return `Reminder emailed to ${who}`;
		case "message_sent":
			return `${label(MESSAGES, detail.what)} sent to ${who}`;
		case "replied":
			return `Email from ${who}`;
		case "wrote":
			return `${who} used the contact form`;
		case "unsubscribed":
			return `${who} unsubscribed from ${detail.what}`;
		case "resubscribed":
			return `${who} turned emails back on`;
		case "form_done":
			return `Form finished by ${who}`;
		case "form_cancelled":
			return `Form for ${who} cancelled`;
		case "sign_in":
			return "Signed in";
		case "password_changed":
			return "Password changed";
		case "vault_created":
			return "Vault set up";
		case "vault_deleted":
			return "Vault and its logins deleted";
		case "login_sent":
			return `Login sent by ${who}`;
		case "login_opened":
			return `Login opened: ${detail.label}`;
		case "login_deleted":
			return `Login deleted: ${detail.label}`;
		case "form_passed_on":
			return `Passed to ${detail.name}: ${detail.ask}`;
		default:
			return kind.replaceAll("_", " ");
	}
}

// A date with no time, like 2027-01-04
export const formatDay = (day: string) =>
	new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" }).format(new Date(day));

// Like "Mon, Jan 4", with the year unless it's this one
export const formatShortDay = (day: string, now = new Date()) =>
	new Intl.DateTimeFormat("en-CA", {
		weekday: "short",
		month: "short",
		day: "numeric",
		year: day.startsWith(String(now.getFullYear())) ? undefined : "numeric",
		timeZone: "UTC"
	}).format(new Date(day));

export const formatMoment = (iso: string) =>
	new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: TIME_ZONE }).format(
		new Date(iso)
	);

export function daysUntil(day: string, now: Date): number {
	// en-CA writes dates as 2027-01-04
	const today = new Intl.DateTimeFormat("en-CA", {
		timeZone: TIME_ZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	}).format(now);
	return Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
}

export function describeDays(days: number): string {
	if (days === 0) return "Today";
	if (days === 1) return "Tomorrow";
	if (days === -1) return "Yesterday";
	return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

export const isOverdue = (day: string, now: Date) => daysUntil(day, now) < 0;

export function describeDue(day: string, now: Date): string {
	const days = daysUntil(day, now);
	if (days < 0) return `Overdue by ${-days} ${days === -1 ? "day" : "days"}`;
	return `Due ${days > DUE_DAYS ? formatDay(day) : describeDays(days).toLowerCase()}`;
}
