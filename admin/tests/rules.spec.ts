import { describe, expect, it } from "vitest";
import { invite, reminder, textLink } from "../src/lib/forms/messages";
import {
	MAX_MESSAGE_WORDS,
	countWords,
	templateProblems,
	visibleQuestions
} from "../src/lib/forms/types";
import type { Question } from "../src/lib/forms/types";
import { suggestedPages, websiteIntake } from "../src/lib/forms/website-intake";
import {
	inBusinessHours,
	jobKey,
	nextAction,
	type ReminderState
} from "../src/lib/server/reminders";
import { createToken, hashToken, isLinkOpen, isTokenShaped } from "../src/lib/server/tokens";

// BC has stayed on UTC-7 all year since March 2026, so 18:00Z is 11am. 2027-01-04 is a Monday.
// A failure in the hours test on another machine means its time zone data predates that change
const at = (iso: string) => new Date(iso);
const sent: ReminderState = {
	status: "sent",
	sentAt: at("2027-01-04T18:00:00Z"),
	remindersSent: 0,
	lastReminderAt: null,
	pausedUntil: null,
	lastHeardAt: null,
	lastAutoMessageAt: at("2027-01-04T18:00:00Z")
};

describe("reminders", () => {
	it("waits 3 days, then reminds", () => {
		expect(nextAction(sent, at("2027-01-07T17:59:00Z"))).toBe("wait");
		expect(nextAction(sent, at("2027-01-07T18:00:00Z"))).toBe("remind");
	});

	it("reminds again after 4 more, then hands over to Jacob", () => {
		const once = {
			...sent,
			remindersSent: 1,
			lastReminderAt: at("2027-01-07T18:00:00Z"),
			lastAutoMessageAt: at("2027-01-07T18:00:00Z")
		};
		expect(nextAction(once, at("2027-01-08T18:00:00Z"))).toBe("wait");
		expect(nextAction(once, at("2027-01-11T18:00:00Z"))).toBe("remind");
		const twice = { ...once, remindersSent: 2, lastReminderAt: at("2027-01-11T18:00:00Z") };
		expect(nextAction(twice, at("2027-01-14T18:00:00Z"))).toBe("wait");
		expect(nextAction(twice, at("2027-01-15T18:00:00Z"))).toBe("hand_over");
	});

	it("only sends on weekdays, 9 to 5 Vancouver time, all year", () => {
		expect(inBusinessHours(at("2027-01-09T18:00:00Z"))).toBe(false); // Saturday
		expect(inBusinessHours(at("2027-01-04T15:59:00Z"))).toBe(false); // 8:59am
		expect(inBusinessHours(at("2027-01-04T16:00:00Z"))).toBe(true); // 9am
		expect(inBusinessHours(at("2027-01-05T00:00:00Z"))).toBe(false); // 5pm Monday
		expect(inBusinessHours(at("2027-07-05T16:00:00Z"))).toBe(true); // 9am in July
	});

	it("stops when finished, cancelled or paused", () => {
		const now = at("2027-01-07T18:00:00Z");
		expect(nextAction({ ...sent, status: "done" }, now)).toBe("wait");
		expect(nextAction({ ...sent, status: "cancelled" }, now)).toBe("wait");
		expect(nextAction({ ...sent, pausedUntil: at("2027-01-20T00:00:00Z") }, now)).toBe("wait");
	});

	it("starts the wait again after hearing from them", () => {
		const heard = { ...sent, lastHeardAt: at("2027-01-06T18:00:00Z") };
		expect(nextAction(heard, at("2027-01-08T18:00:00Z"))).toBe("wait");
		expect(nextAction(heard, at("2027-01-11T18:00:00Z"))).toBe("remind");
	});

	it("leaves 3 days after any other automatic message", () => {
		const busy = { ...sent, lastAutoMessageAt: at("2027-01-06T18:00:00Z") };
		expect(nextAction(busy, at("2027-01-07T18:00:00Z"))).toBe("wait");
	});

	it("gives each reminder its own key, the same on a repeat run", () => {
		expect(jobKey("a", "remind", 0)).toBe(jobKey("a", "remind", 0));
		expect(jobKey("a", "remind", 0)).not.toBe(jobKey("a", "remind", 1));
	});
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

	it("refuses a long follow-up", () => {
		const { questions } = websiteIntake("trades");
		expect(templateProblems({ key: "x", title: "x", questions })).toContain(
			"Keep it to 3 questions."
		);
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

	it("keeps messages under the word limit", () => {
		for (const make of [invite, reminder])
			for (const count of [1, 3, 8]) {
				const message = make({
					name: "Sam Smith",
					count,
					url: "https://example.com/f/x",
					website: true
				});
				expect(countWords(message.body)).toBeLessThan(MAX_MESSAGE_WORDS);
				expect(message.body).toMatch(/^Hi Sam,/);
			}
	});

	it("builds a text with the link in it", () => {
		const link = textLink("(250) 555-0100", { body: "Hi & hello", url: "https://example.com/f/x" });
		expect(link).toBe(
			"sms:+12505550100?&body=Hi%20%26%20hello%20https%3A%2F%2Fexample.com%2Ff%2Fx"
		);
	});
});
