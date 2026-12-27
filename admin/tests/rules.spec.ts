import { describe, expect, it } from "vitest";
import {
	changePassword,
	filesReminder,
	askToQuote,
	invite,
	reminder,
	secondReminder,
	textLink
} from "../src/lib/forms/messages";
import {
	MAX_MESSAGE_WORDS,
	countWords,
	templateProblems,
	visibleQuestions
} from "../src/lib/forms/types";
import { fieldsIn, isBlank, MAX_FIELDS, stagesFor } from "../src/lib/forms/stages";
import type { AnswerValue, Question } from "../src/lib/forms/types";
import { suggestedPages, websiteIntake } from "../src/lib/forms/website-intake";
import {
	inBusinessHours,
	isApproved,
	nextDue,
	type ReminderState
} from "../src/lib/server/reminders";
import { timeAgo } from "../src/lib/time";
import { createToken, hashToken, isLinkOpen, isTokenShaped } from "../src/lib/server/tokens";

// BC has stayed on UTC-7 all year since March 2026, so 18:00Z is 11am. 2027-01-04 is a Monday.
// A failure in the hours test on another machine means its time zone data predates that change
const at = (iso: string) => new Date(iso);
const sent: ReminderState = {
	status: "sent",
	stage: "intake",
	reminders: true,
	unsubscribed: false,
	waiting: true,
	sentAt: at("2027-01-04T18:00:00Z"),
	completedAt: null,
	remindersSent: 0,
	lastReminderAt: null,
	snoozedAt: null,
	approvedAt: null,
	pausedUntil: null,
	lastHeardAt: null,
	lastAutoMessageAt: null
};
const next = (change: Partial<ReminderState> = {}) => {
	const due = nextDue({ ...sent, ...change });
	return due && [due.action, due.at.toISOString().slice(0, 13)];
};

describe("reminders", () => {
	it("come up after 3 days, then 4 more, then hand over to Jacob", () => {
		expect(next()).toEqual(["remind", "2027-01-07T18"]);
		const once = { remindersSent: 1, lastReminderAt: at("2027-01-07T18:00:00Z") };
		const lastAutoMessageAt = once.lastReminderAt;
		expect(next({ ...once, lastAutoMessageAt })).toEqual(["remind", "2027-01-11T18"]);
		expect(next({ remindersSent: 2, lastReminderAt: at("2027-01-11T18:00:00Z") })).toEqual([
			"hand_over",
			"2027-01-15T18"
		]);
	});

	it("only for forms that were emailed, with something still to come", () => {
		expect(next({ reminders: false })).toBeNull();
		expect(next({ waiting: false })).toBeNull();
		expect(next({ status: "cancelled" })).toBeNull();
		expect(next({ stage: "paused" })).toBeNull();
		expect(next({ stage: "closed" })).toBeNull();
		expect(next({ stage: "managed" })).not.toBeNull();
	});

	it("wait again after hearing from them, finishing or being put off", () => {
		const later = at("2027-01-06T18:00:00Z");
		for (const key of ["lastHeardAt", "completedAt", "snoozedAt"])
			expect(next({ [key]: later }), key).toEqual(["remind", "2027-01-09T18"]);
	});

	it("leave 3 days after any other automatic message, and wait out a pause", () => {
		expect(next({ lastAutoMessageAt: at("2027-01-06T18:00:00Z") })?.[1]).toBe("2027-01-09T18");
		expect(next({ pausedUntil: at("2027-01-20T07:00:00Z") })?.[1]).toBe("2027-01-20T07");
	});

	it("only count a yes given for this reminder", () => {
		const due = nextDue(sent)!;
		expect(isApproved(due, { approvedAt: null })).toBe(false);
		expect(isApproved(due, { approvedAt: at("2027-01-06T18:00:00Z") })).toBe(false);
		expect(isApproved(due, { approvedAt: at("2027-01-07T19:00:00Z") })).toBe(true);
	});

	it("only go out on weekdays, 9 to 5 Vancouver time, all year", () => {
		expect(inBusinessHours(at("2027-01-09T18:00:00Z"))).toBe(false); // Saturday
		expect(inBusinessHours(at("2027-01-04T15:59:00Z"))).toBe(false); // 8:59am
		expect(inBusinessHours(at("2027-01-04T16:00:00Z"))).toBe(true); // 9am
		expect(inBusinessHours(at("2027-01-05T00:00:00Z"))).toBe(false); // 5pm Monday
		expect(inBusinessHours(at("2027-07-05T16:00:00Z"))).toBe(true); // 9am in July
	});
});

it("says how long ago something happened", () => {
	const now = at("2027-01-10T18:00:00Z");
	expect(timeAgo(at("2027-01-10T17:59:30Z"), now)).toBe("Just now");
	expect(timeAgo(at("2027-01-10T17:55:00Z"), now)).toBe("5 minutes ago");
	expect(timeAgo(at("2027-01-10T16:30:00Z"), now)).toBe("1 hour ago");
	expect(timeAgo(at("2027-01-08T17:00:00Z"), now)).toBe("2 days ago");
	expect(timeAgo(at("2027-01-03T18:00:00Z"), now)).toBe("January 3, 2027");
});

describe("form links", () => {
	it("can be made again, but only with the secret", () => {
		const token = createToken("form-1", "secret");
		expect(isTokenShaped(token)).toBe(true);
		expect(createToken("form-1", "secret")).toBe(token);
		expect(createToken("form-2", "secret")).not.toBe(token);
		expect(createToken("form-1", "another")).not.toBe(token);
		expect(hashToken(token)).not.toContain(token);
	});

	it("close when finished, revoked, expired or given no expiry", () => {
		const now = at("2027-01-04T18:00:00Z");
		const later = "2027-02-01T00:00:00Z";
		expect(isLinkOpen({ status: "sent", expires_at: later }, now)).toBe(true);
		expect(isLinkOpen({ status: "done", expires_at: later }, now)).toBe(false);
		expect(isLinkOpen({ status: "cancelled", expires_at: later }, now)).toBe(false);
		expect(isLinkOpen({ status: "sent", expires_at: "2027-01-01T00:00:00Z" }, now)).toBe(false);
		expect(isLinkOpen({ status: "sent", expires_at: null }, now)).toBe(false);
	});
});

describe("client forms stay easy", () => {
	it("keeps every version of the first form within the limits", () => {
		for (const business of Object.keys(suggestedPages)) {
			expect(templateProblems(websiteIntake(business))).toEqual([]);
			expect(templateProblems(websiteIntake(business, ["Decks"]))).toEqual([]);
			expect(suggestedPages[business]).toHaveLength(5);
		}
	});

	it("limits the first form, but not a follow-up", () => {
		const questions = Array.from({ length: 9 }, (_, i): Question => ({
			id: `q${i}`,
			type: "tell",
			ask: "What's new?"
		}));
		const form = { key: "x", title: "x", questions };
		expect(templateProblems({ ...form, first: true })).toEqual(["Keep it to 8 questions."]);
		expect(templateProblems(form)).toEqual([]);
	});

	it("only asks what the earlier answers call for", () => {
		const list: Question[] = [
			{ id: "a", type: "choice", ask: "A?", choices: [] },
			{ id: "b", type: "tell", ask: "B?", when: { question: "a", is: ["Yes"] } }
		];
		expect(visibleQuestions(list, { a: "Yes" })).toHaveLength(2);
		expect(visibleQuestions(list, { a: "No" })).toHaveLength(1);
		expect(visibleQuestions(list, {})).toHaveLength(1);
	});

	it("shows at most 3 fields on a screen, and every question once", () => {
		const login: Question = { id: "l", type: "login", ask: "Login?" };
		const tell = (id: string): Question => ({ id, type: "tell", ask: `${id}?` });
		const forms = [
			websiteIntake("trades").questions,
			websiteIntake("trades", ["Decks"]).questions,
			// Only part of the first form is still needed
			websiteIntake("trades").questions.filter((q) => ["details", "photos"].includes(q.id)),
			[tell("a"), tell("b"), tell("c")],
			[tell("a"), login, tell("b")]
		];
		for (const questions of forms) {
			const stages = stagesFor(questions);
			for (const { parts } of stages) {
				expect(parts.length).toBeGreaterThan(0);
				expect(parts.reduce((sum, q) => sum + fieldsIn(q), 0)).toBeLessThanOrEqual(MAX_FIELDS);
			}
			const parts = stages.flatMap((stage) => stage.parts);
			expect(new Set(parts.map((q) => q.id))).toEqual(new Set(questions.map((q) => q.id)));
			const fields = (list: Question[]) =>
				list.flatMap((q) => (q.type === "confirm" ? q.fields.map((f) => f.id) : [])).sort();
			expect(fields(parts)).toEqual(fields(questions));
		}
		expect(stagesFor(forms[0]).map((stage) => stage.label)).toEqual([
			"Contact",
			"Business",
			"Website",
			"Files",
			"Timing"
		]);
		expect(stagesFor(forms[3])).toHaveLength(1);
	});

	it("numbers the steps of a long follow-up, and keeps what an answer leads to beside it", () => {
		const tell = (id: string): Question => ({ id, type: "tell", ask: `${id}?` });
		const change: Question = { ...tell("c-change"), when: { question: "c", is: ["Not quite"] } };
		const stages = stagesFor([tell("a"), tell("b"), tell("c"), change, tell("d")]);
		expect(stages.map((s) => s.parts.map((q) => q.id))).toEqual([
			["a", "b"],
			["c", "c-change", "d"]
		]);
		expect(stages.map((s) => [s.label, s.title])).toEqual([
			["", "Step 1 of 2"],
			["", "Step 2 of 2"]
		]);
	});

	it("knows when something was left empty", () => {
		const empty: AnswerValue[] = [
			null,
			" ",
			[],
			{ url: " ", instead: null },
			{ name: "", phone: " " }
		];
		for (const value of empty) expect(isBlank(value)).toBe(true);
		for (const value of ["a", ["a"], { url: "a", instead: null }, { url: "", instead: "a" }])
			expect(isBlank(value)).toBe(false);
		expect(isBlank({ name: "", phone: "1" })).toBe(false);
	});

	it("keeps messages under the word limit", () => {
		for (const make of [invite, reminder, secondReminder])
			for (const count of [1, 3, 8])
				for (const started of [true, false])
					for (const ask of [undefined, "word ".repeat(14).trim()]) {
						const message = make({
							started,
							name: "Sam Smith",
							business: "The Test Bakery",
							count,
							url: "https://example.com/f/x",
							website: true,
							ask
						});
						expect(countWords(message.body)).toBeLessThan(MAX_MESSAGE_WORDS);
						expect(message.body).toMatch(/^Hi Sam,/);
						expect(message.body).toContain("the Test Bakery website");
						// The wording cold sales emails use
						expect(message.subject + message.body).not.toMatch(/quick question/i);
					}
	});

	it("names the business only when it has a name of its own", () => {
		const subject = (business: string, website = true) =>
			invite({ name: "Sam Smith", business, count: 1, url: "", website }).subject;
		expect(subject("Test Bakery")).toBe("Next step for the Test Bakery website");
		expect(subject("Sam Smith")).toBe("Next step for your website");
		expect(subject("Test Bakery", false)).toBe("Next step for your project");
	});

	it("quotes a follow-up's first question that makes sense by itself", () => {
		const draft: Question = {
			id: "a",
			type: "tell",
			ask: "Does this sound right?",
			look: "https://example.com"
		};
		const login: Question = { id: "b", type: "login", ask: "What's the login?" };
		const menu: Question = { id: "c", type: "tell", ask: "What's on the menu?" };
		expect(askToQuote([draft, login, menu], {})).toBe("What's on the menu?");
		expect(askToQuote([draft, login], {})).toBeUndefined();
		expect(askToQuote([menu], { c: { value: "Pie", skipped: false } })).toBeUndefined();
		expect(askToQuote(websiteIntake("trades").questions, {})).toBeUndefined();
	});

	it("keeps the text about changing a password short too", () => {
		expect(countWords(changePassword("Sam Smith"))).toBeLessThan(MAX_MESSAGE_WORDS);
	});

	it("asks for promised files without using Jacob's names for them", () => {
		const ask = (...items: string[]) => filesReminder({ name: "Sam Smith", items });
		expect(ask("photos", "logo").subject).toBe("Your logo and photos");
		expect(ask("logo").body).toBe(
			"Hi Sam, when you have a moment, could you send your logo? Just reply to this email and attach it."
		);
		expect(ask("added-1", "added-2", "logo").subject).toBe("Your logo and files");
		expect(ask("logo", "photos", "added-1").subject).toBe("Your logo, photos and files");
	});

	it("builds a text with the link in it", () => {
		const link = textLink("(250) 555-0100", { body: "Hi & hello", url: "https://example.com/f/x" });
		expect(link).toBe(
			"sms:+12505550100?&body=Hi%20%26%20hello%20https%3A%2F%2Fexample.com%2Ff%2Fx"
		);
	});
});
