// How a client's form and the project's checklist affect each other. Pure, and safe in the browser
import { formatPhone } from "#lib/phone.ts";
import {
	formatDay,
	isOutstanding,
	type Item,
	type Known,
	type Status,
	type Waiting
} from "#lib/projects.ts";
import { BY_EMAIL, type Answer, type Question } from "./types.ts";
import { websiteIntake } from "./website-intake.ts";

export type RequestStatus = "draft" | "sent" | "started" | "done" | "cancelled";

type Progress = Pick<Item, "status" | "waiting_on">;

// Still has to come from the client. Anything Jacob took on, has already asked for or has is left out
export const isWanted = ({ status, waiting_on }: Progress) =>
	["needed", "stand_in"].includes(status) && waiting_on === "client";

// What the first form still has to ask
export function questionsToAsk(items: (Progress & Pick<Item, "key">)[], known: Known): Question[] {
	const wanted = new Set(items.filter(isWanted).map((i) => i.key));
	// Within what an answer can hold
	const services = (known.services ?? []).map((s) => s.slice(0, 300)).slice(0, 40);
	return websiteIntake(known.business ?? "other", services).questions.filter((q) =>
		wanted.has(q.id)
	);
}

// They said they'll email the files, which may not have arrived
export const isByEmail = ({ value }: Answer) =>
	!!value && typeof value === "object" && "instead" in value && value.instead === BY_EMAIL;

// Where an answer leaves its item on the checklist, or null to leave it alone
export function itemAfter(q: Question, answer: Answer, item: Progress): Progress | null {
	if (!isOutstanding(item)) return null;
	const to = (status: Status, waiting_on: Waiting) => ({ status, waiting_on });
	// Still waiting on the client until Jacob has the files and marks them received himself
	if (isByEmail(answer)) return item.status === "received" ? null : to("asked", "client");
	// Where skipping has its own wording, such as "there's no rush", it's an answer
	// Skipping a login means a call, so it's still needed
	const said = q.skip && q.type !== "login";
	if (!answer.passedTo && (!answer.skipped || said)) return to("received", "me");
	return to(item.status === "stand_in" ? "stand_in" : "needed", "me");
}

// An answer in words, one line each
export function describeAnswer(q: Question, answer: Answer | undefined): string[] {
	if (!answer) return ["Not answered yet"];
	if (answer.passedTo) return [`Passed to ${answer.passedTo}`];
	if (isByEmail(answer)) return ["Sending by email"];
	if (answer.skipped) return [q.skip ?? "Not sure"];
	const { value } = answer;
	if (q.type === "login") return ["Sent to the vault"];
	if (q.type === "confirm") {
		const details = value as Record<string, string>;
		return q.fields
			.filter((f) => details[f.id])
			.map((f) => `${f.label}: ${f.input === "tel" ? formatPhone(details[f.id]) : details[f.id]}`);
	}
	if (q.type === "date") return [formatDay(value as string)];
	if (q.type === "link") {
		const { url, instead } = value as { url: string; instead: string | null };
		return [instead ?? url];
	}
	return Array.isArray(value) ? value : [String(value)];
}
