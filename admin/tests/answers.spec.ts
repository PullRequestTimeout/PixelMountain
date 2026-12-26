import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, fileProblem, isAnswered } from "../src/lib/forms/answers";
import { websiteIntake } from "../src/lib/forms/website-intake";

const get = (id: string) => websiteIntake("trades").questions.find((q) => q.id === id)!;
const stored = { id: "7b0e3f0c-7f0f-4a54-9a49-3f4f0f8f2a11", name: "logo.svg" };

describe("answers", () => {
	it("accepts a real answer to every kind of question", () => {
		const details = { name: "Sam's Decks", phone: "", email: "", address: "", hours: "" };
		expect(isAnswered(get("details"), details)).toBe(true);
		expect(isAnswered(get("goal"), ["Call me"])).toBe(true);
		expect(isAnswered(get("pages"), ["Home", "Our Story"])).toBe(true);
		expect(isAnswered(get("services"), { text: "Decks", voice: null })).toBe(true);
		expect(isAnswered(get("services"), { text: "", voice: stored })).toBe(true);
		expect(isAnswered(get("logo"), { files: [stored], instead: null })).toBe(true);
		expect(isAnswered(get("logo"), { files: [], instead: "I need one" })).toBe(true);
		expect(isAnswered(get("domain"), "No")).toBe(true);
		expect(isAnswered(get("deadline"), "2027-03-01")).toBe(true);
	});

	it("refuses empty, invented or oversized ones", () => {
		expect(isAnswered(get("details"), { name: "x", admin: "true" })).toBe(false);
		expect(isAnswered(get("goal"), [])).toBe(false);
		expect(isAnswered(get("goal"), ["Something else"])).toBe(false);
		expect(isAnswered(get("pages"), ["1", "2", "3", "4", "5", "6"])).toBe(false);
		expect(isAnswered(get("pages"), ["Home", "Home"])).toBe(false);
		expect(isAnswered(get("services"), { text: " ", voice: null })).toBe(false);
		expect(isAnswered(get("services"), { text: "x".repeat(5001), voice: null })).toBe(false);
		expect(isAnswered(get("logo"), { files: [], instead: null })).toBe(false);
		expect(isAnswered(get("domain"), "Maybe")).toBe(false);
		expect(isAnswered(get("deadline"), "2027-02-31")).toBe(false);
	});

	it("explains a file it can't take", () => {
		const photo = { name: "deck.jpg", type: "image/jpeg", size: 1000 };
		expect(fileProblem(get("photos"), photo)).toBeNull();
		expect(fileProblem(get("photos"), { ...photo, type: "application/pdf" })).toMatch(/photo/);
		expect(fileProblem(get("photos"), { ...photo, size: MAX_FILE_BYTES + 1 })).toMatch(/too big/);
		expect(fileProblem(get("logo"), { ...photo, type: "application/pdf" })).toBeNull();
	});
});
