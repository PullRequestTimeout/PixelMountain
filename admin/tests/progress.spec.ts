import { describe, expect, it } from "vitest";
import { canAskFor, followUpQuestion } from "../src/lib/forms/follow-up.ts";
import { BY_EMAIL, templateProblems } from "../src/lib/forms/types.ts";
import { describeAnswer, itemAfter, questionsToAsk } from "../src/lib/forms/progress.ts";
import { websiteIntake } from "../src/lib/forms/website-intake.ts";
import { startingItems, type Item } from "../src/lib/projects.ts";

const items = startingItems("pro").map((i) => ({ ...i, status: "needed" as Item["status"] }));
const get = (id: string) => websiteIntake("trades").questions.find((q) => q.id === id)!;
const needed = { status: "needed", waiting_on: "client" } as const;

describe("what a form asks", () => {
	it("is all 8 questions to begin with", () => {
		expect(questionsToAsk(items, {})).toHaveLength(8);
	});

	it("leaves out what's in, already asked for, or with Jacob", () => {
		const some = items.map((i) => {
			if (i.key === "logo") return { ...i, status: "received" as const };
			if (i.key === "pages") return { ...i, status: "asked" as const };
			return i.key === "photos" ? { ...i, waiting_on: "me" as const } : i;
		});
		const ids = questionsToAsk(some, {}).map((q) => q.id);
		expect(ids).toEqual(["details", "goal", "services", "domain", "deadline"]);
		expect(questionsToAsk([], {})).toEqual([]);
	});

	it("uses what's already known", () => {
		const asked = questionsToAsk(items, { business: "food", services: ["Bread"] });
		expect(JSON.stringify(asked)).toContain("Menu");
		expect(asked.find((q) => q.id === "services")?.type).toBe("choices");
	});
});

describe("a form for things Jacob added", () => {
	it("only asks for his own items that still have to come from the client", () => {
		expect(canAskFor({ ...needed, key: "added-1" })).toBe(true);
		expect(canAskFor({ ...needed, key: "logo" })).toBe(false);
		expect(canAskFor({ ...needed, key: "added-1", status: "asked" })).toBe(false);
		expect(canAskFor({ ...needed, key: "added-1", waiting_on: "me" })).toBe(false);
	});

	it("keeps them short", () => {
		const of = (count: number, ask: string) =>
			templateProblems({
				key: "x",
				title: "x",
				questions: Array.from({ length: count }, (_, i) =>
					followUpQuestion(`added-${i}`, ask, "words")
				)
			});
		expect(of(3, "Can you send the new menu?")).toEqual([]);
		expect(of(4, "Can you send the new menu?")).toEqual(["Keep it to 3 questions."]);
		expect(of(1, "word ".repeat(15).trim())[0]).toContain("14 words");
	});

	it("passes a no to Jacob as well as a yes", () => {
		const q = followUpQuestion("added-1", "Can we use this review?", "yesno");
		expect(itemAfter(q, { value: "No", skipped: false }, needed)?.status).toBe("received");
	});
});

describe("what an answer does to the checklist", () => {
	it("passes it to Jacob", () => {
		const answer = { value: "Decks", skipped: false };
		expect(itemAfter(get("services"), answer, needed)).toEqual({
			status: "received",
			waiting_on: "me"
		});
	});

	it("counts a skip as an answer only where it means something", () => {
		const skip = { value: null, skipped: true };
		expect(itemAfter(get("logo"), skip, needed)?.status).toBe("needed");
		expect(itemAfter(get("deadline"), skip, needed)?.status).toBe("received");
	});

	it("waits for emailed files until Jacob marks them himself", () => {
		const answer = { value: { url: "", instead: BY_EMAIL }, skipped: false };
		const asked = { status: "asked", waiting_on: "client" } as const;
		expect(itemAfter(get("logo"), answer, asked)).toEqual(asked);
		expect(itemAfter(get("logo"), answer, needed)).toEqual(asked);
		expect(itemAfter(get("logo"), answer, { status: "received", waiting_on: "me" })).toBeNull();
		expect(describeAnswer(get("logo"), answer)).toEqual(["Sending by email"]);
	});

	it("never reopens something that's finished", () => {
		const answer = { value: "Decks", skipped: false };
		expect(itemAfter(get("services"), answer, { ...needed, status: "done" })).toBeNull();
	});
});

it("puts answers in words", () => {
	const say = (id: string, value: never) => describeAnswer(get(id), { value, skipped: false });
	expect(say("details", { name: "Decks", phone: "2505550100", hours: "" } as never)).toEqual([
		"Business name: Decks",
		"Phone: +1 (250) 555 - 0100"
	]);
	expect(say("logo", { url: "", instead: "I need one" } as never)).toEqual(["I need one"]);
	expect(say("deadline", "2027-03-01" as never)).toEqual(["March 1, 2027"]);
	expect(describeAnswer(get("deadline"), { value: null, skipped: true })).toEqual([
		"No, there's no rush"
	]);
	expect(describeAnswer(get("logo"), undefined)).toEqual(["Not answered yet"]);
});
