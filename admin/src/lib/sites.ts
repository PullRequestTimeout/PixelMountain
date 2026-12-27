// The websites Jacob looks after, and the rules for what needs his attention. Pure, and safe in the browser.
import { TIME_ZONE } from "#lib/time.ts";

const DAY = 86_400_000;

export type Site = {
	id: string;
	client_id: string | null;
	url: string;
	repo: string;
	active: boolean;
	send_reports: boolean;
	checked_at: string | null;
	fails: number;
	down_since: string | null;
	problem: string;
	certificate_expires_at: string | null;
	created_at: string;
};

export const domainOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

// One failed check is often only a slow moment, so it takes two in a row
export const FAILS = 2;
export const isDown = ({ active, fails }: Pick<Site, "active" | "fails">) =>
	active && fails >= FAILS;

export function siteState(site: Pick<Site, "active" | "fails" | "checked_at">): string {
	if (!site.active) return "Not being checked";
	if (!site.checked_at) return "First check in a few minutes";
	return isDown(site) ? "Down" : "Up";
}

// Hosts renew these about a month ahead, so this close means something's wrong
export const CERTIFICATE_DAYS = 14;
export const certificateDays = (expires: string, now: Date) =>
	Math.floor((new Date(expires).getTime() - now.getTime()) / DAY);

export const LEVELS = { high: "Fix now", medium: "Fix soon", low: "Worth doing" } as const;
export type Level = keyof typeof LEVELS;
const ORDER: Level[] = ["high", "medium", "low"];

// `fix` is what to do about it. A check that couldn't be made has a reason instead of a level
export type Result = { id: string; label: string } & (
	| { state: "ok" }
	| { state: "unknown"; detail: string }
	| { state: "problem"; level: Level; detail: string; fix: string }
);
export type Problem = Extract<Result, { state: "problem" }>;

export const problemsIn = (results: Result[]): Problem[] =>
	results
		.filter((r): r is Problem => r.state === "problem")
		.toSorted((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level));

// Good enough to tell a client that nothing serious was found
export const isClear = (results: Result[]) =>
	results.every((r) => r.state === "ok" || (r.state === "problem" && r.level === "low"));

export const BY_HAND = {
	two_factor: "Two-factor login is on for the domain, the host and their email",
	access: "Only people who still need access have it",
	accounts: "Old accounts have been removed",
	backups: "There's a recent backup, and you know how to restore it"
} as const;
export type ByHand = keyof typeof BY_HAND;

export const CHECK_EVERY = 90;
export const isCheckDue = (last: string | null | undefined, now: Date) =>
	!last || now.getTime() - new Date(last).getTime() >= CHECK_EVERY * DAY;

export type Days = { checks: number; failures: number }[];
// Like 99.98, rounded down so it only says 100 when every check worked. Null with nothing to go on
export function uptime(days: Days): number | null {
	const total = days.reduce((sum, d) => sum + d.checks, 0);
	const failed = days.reduce((sum, d) => sum + d.failures, 0);
	return total ? Math.floor(((total - failed) / total) * 10_000) / 100 : null;
}

export function describeLength(ms: number): string {
	const minutes = Math.max(1, Math.round(ms / 60_000));
	if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
	const hours = Math.round(minutes / 60);
	if (hours < 48) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
	return `${Math.round(hours / 24)} days`;
}

// "2027-01-01" becomes "January 2027"
export const formatMonth = (month: string, year = true) =>
	new Intl.DateTimeFormat("en-CA", {
		month: "long",
		...(year && { year: "numeric" }),
		timeZone: TIME_ZONE
	}).format(new Date(`${month}T12:00:00-07:00`));

// What a client's monthly report says, kept as it was then. It never lists what's wrong with a site
export type Report = {
	domain: string;
	uptime: number | null;
	checks: number;
	outages: { count: number; ms: number };
	speed: number | null;
	// The day of a security check that found nothing serious
	secure_on: string | null;
};

// The middle of the email. At most three sentences
export function describeReport({ uptime: up, speed, secure_on }: Report): string {
	const lines = [
		up === null
			? ""
			: up === 100
				? "It was up every time I checked."
				: `It was up ${up}% of the time.`,
		speed === null ? "" : `Google scored its speed on phones ${speed} out of 100.`,
		secure_on ? "I also did a routine security check, and it found nothing serious." : ""
	];
	return lines.filter(Boolean).join(" ");
}
