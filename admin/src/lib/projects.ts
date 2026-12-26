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

type Counted = {
	stage: Stage;
	launch_on: string | null;
	items: Pick<Item, "status" | "waiting_on">[];
};

export const countWaiting = ({ items }: Pick<Counted, "items">, on: Waiting) =>
	items.filter((i) => isOutstanding(i) && i.waiting_on === on).length;

// A project waiting on both is in both lists. With nothing outstanding, the next move is Jacob's,
// except on a launched site, which only shows while it has updates to do. Those come last
export function groupForToday<T extends Counted>(projects: T[]) {
	const active = projects.filter(isActive).toSorted(byLaunch);
	const all = [...active, ...projects.filter(isLaunched)];
	return {
		me: all.filter((p) => countWaiting(p, "me") || (isActive(p) && !p.items.some(isOutstanding))),
		client: all.filter((p) => countWaiting(p, "client")),
		launches: active.filter((p) => p.launch_on)
	};
}

// Soonest first, and those without a date last
function byLaunch(a: Counted, b: Counted) {
	return (a.launch_on ?? "9999").localeCompare(b.launch_on ?? "9999");
}

// What's already known about the business. It prefills the client's form
export type Known = {
	details?: Record<string, string>;
	business?: string;
	services?: string[];
};

export type Activity = {
	id: number;
	kind: string;
	detail: Record<string, string>;
	created_at: string;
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
		case "form_done":
			return `Form finished by ${who}`;
		case "form_cancelled":
			return `Form for ${who} cancelled`;
		case "form_passed_on":
			return `Passed to ${detail.name}: ${detail.ask}`;
		default:
			return kind.replaceAll("_", " ");
	}
}

// A date with no time, like 2027-01-04
export const formatDay = (day: string) =>
	new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" }).format(new Date(day));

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
