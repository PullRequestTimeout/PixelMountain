// Decides when a client should hear from Jacob without having asked. Pure, so every rule can be tested;
// messages.ts does the loading and sending. Nothing goes out until he says yes.
import { isLaunched, isWebsite, type Stage } from "#lib/projects.ts";
import { isShoot } from "#lib/templates.ts";
import { dayIn, startOfDay } from "#lib/time.ts";
import { MESSAGE_GAP } from "./reminders.ts";

const DAY = 86_400_000;

// Reports come from reports.ts instead
export type MessageKind = "check_in" | "launched" | "testimonial" | "rebook" | "report";

const EVERY = 14 * DAY;
// Days after a project is finished, and when it's too late to bring up. The end keeps old projects from
// all being suggested at once
const AFTER = {
	launched: [14, 30],
	testimonial: [45, 120],
	rebook: [335, 395]
} as const;
type Once = keyof typeof AFTER;

export type ProjectState = {
	id: string;
	stage: Stage;
	package: string | null;
	createdAt: Date;
	finishedAt: Date | null;
	launchOn: string | null;
	// Every time they've been in touch, either way: replies, emails, forms, reminders
	touches: (Date | null)[];
	lastAutoMessageAt: Date | null;
	pausedUntil: Date | null;
	// What's been sent or skipped before
	past: { kind: string; at: Date }[];
};

export type Suggestion = { kind: MessageKind; key: string; at: Date };

// The day it went live, or a shoot was done. A launch date that's passed counts, for projects added after
function finished({ stage, package: chosen, finishedAt, launchOn }: ProjectState, now: Date) {
	if (!(isLaunched({ stage }) || (stage === "closed" && isShoot(chosen)))) return null;
	if (finishedAt) return finishedAt;
	return launchOn && launchOn <= dayIn(now) ? startOfDay(launchOn) : null;
}

const suits: Record<Once, (project: ProjectState) => boolean> = {
	// On monthly management, the monthly report does this
	launched: (p) => isWebsite(p.package) && p.stage === "live",
	testimonial: () => true,
	rebook: (p) => isShoot(p.package)
};

// What to suggest now, or null
export function suggest(project: ProjectState, now: Date): Suggestion | null {
	const time = (date: Date | null) => date?.getTime() ?? 0;
	const paused = time(project.pausedUntil);
	const due = (kind: MessageKind, id: string, at: number) =>
		at <= now.getTime() ? { kind, key: `${kind}:${id}`, at: new Date(at) } : null;

	if (["building", "review"].includes(project.stage) && isWebsite(project.package)) {
		const since = Math.max(
			time(project.createdAt),
			...project.touches.map(time),
			...project.past.map((p) => time(p.at))
		);
		return due("check_in", `${project.id}:${since}`, Math.max(since + EVERY, paused));
	}

	const end = finished(project, now);
	if (!end) return null;
	const gap = project.lastAutoMessageAt ? time(project.lastAutoMessageAt) + MESSAGE_GAP : 0;
	for (const kind of ["launched", "testimonial", "rebook"] as const) {
		const [from, until] = AFTER[kind].map((days) => time(end) + days * DAY);
		if (now.getTime() > until || !suits[kind](project)) continue;
		if (project.past.some((p) => p.kind === kind)) continue;
		return due(kind, project.id, Math.max(from, gap, paused));
	}
	return null;
}
