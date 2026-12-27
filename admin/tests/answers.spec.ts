import { describe, expect, it } from "vitest";
import { answerSchema, isAnswered, passedOn, readAnswers } from "../src/lib/forms/answers";
import { followUpQuestion } from "../src/lib/forms/follow-up";
import { BY_EMAIL } from "../src/lib/forms/types";
import { websiteIntake } from "../src/lib/forms/website-intake";

const get = (id: string) => websiteIntake("trades").questions.find((q) => q.id === id)!;

describe("answers", () => {
	it("accepts a real answer to every kind of question", () => {
		const details = { name: "Sam's Decks", phone: "", email: "", address: "", hours: "" };
		expect(isAnswered(get("details"), details)).toBe(true);
		expect(isAnswered(get("goal"), ["Call me"])).toBe(true);
		expect(isAnswered(get("pages"), ["Home", "Our Story"])).toBe(true);
		expect(isAnswered(get("services"), "Decks")).toBe(true);
		expect(isAnswered(get("logo"), { url: "https://a.ca/logo", instead: null })).toBe(true);
		expect(isAnswered(get("logo"), { url: "", instead: "I need one" })).toBe(true);
		expect(isAnswered(get("domain"), "No")).toBe(true);
		expect(isAnswered(get("deadline"), "2027-03-01")).toBe(true);
	});

	it("refuses empty, invented or oversized ones", () => {
		expect(isAnswered(get("details"), { name: "x", admin: "true" })).toBe(false);
		expect(isAnswered(get("goal"), [])).toBe(false);
		expect(isAnswered(get("goal"), ["Something else"])).toBe(false);
		expect(isAnswered(get("pages"), ["1", "2", "3", "4", "5", "6"])).toBe(false);
		expect(isAnswered(get("pages"), ["Home", "Home"])).toBe(false);
		expect(isAnswered(get("services"), " ")).toBe(false);
		expect(isAnswered(get("services"), "x".repeat(5001))).toBe(false);
		expect(isAnswered(get("logo"), { url: "", instead: null })).toBe(false);
		expect(isAnswered(get("domain"), "Maybe")).toBe(false);
		expect(isAnswered(get("deadline"), "2027-02-31")).toBe(false);
	});

	it("takes a link to a shared folder, and nothing that isn't a web address", () => {
		const link = (url: string) => isAnswered(get("photos"), { url, instead: null });
		expect(link("https://drive.google.com/drive/folders/abc?usp=sharing")).toBe(true);
		expect(link(" www.dropbox.com/sh/abc ")).toBe(true);
		for (const bad of [
			"",
			"my photos",
			"photos",
			"javascript:alert(1)",
			"data:text/html,x",
			"file:///etc/hosts",
			"https://user@example.com"
		])
			expect(link(bad), bad).toBe(false);
		expect(
			answerSchema(get("photos")).parse({ url: "www.dropbox.com/sh/abc", instead: null })
		).toEqual({ url: "https://www.dropbox.com/sh/abc", instead: null });
		expect(isAnswered(get("photos"), { url: "https://a.ca", instead: "Use my Instagram" })).toBe(
			false
		);
	});

	it("takes a promise to email files, whether or not there are other choices", () => {
		const value = { url: "", instead: BY_EMAIL };
		expect(isAnswered(get("photos"), value)).toBe(true);
		expect(isAnswered(followUpQuestion("added-1", "Can you send the menu?", "link"), value)).toBe(
			true
		);
		expect(isAnswered(get("photos"), { ...value, url: "https://a.ca" })).toBe(false);
	});

	it("reads back who a question was passed to", () => {
		const row = { question_id: "logo", skipped: false };
		expect(readAnswers([{ ...row, value: passedOn("Alex") }]).logo.passedTo).toBe("Alex");
		expect(readAnswers([{ ...row, value: "No" }]).logo).toEqual({ value: "No", skipped: false });
	});
});
