import { describe, expect, it } from "vitest";
import {
	canAskFor,
	followUpQuestion,
	followUpQuestions,
	startingAsk,
	suggestedKey,
	SUGGESTIONS,
	suggestionIn
} from "../src/lib/forms/follow-up.ts";
import { answerSchema } from "../src/lib/forms/answers.ts";
import { BY_EMAIL, templateProblems, visibleQuestions } from "../src/lib/forms/types.ts";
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

describe("follow-up questions", () => {
	const ID = "00000000-0000-4000-8000-000000000001";

	it("start with short wording for everything suggested", () => {
		for (const name of Object.keys(SUGGESTIONS)) {
			const key = suggestedKey(name, ID);
			expect(suggestionIn(key)).toBe(name);
			expect(canAskFor({ ...needed, key })).toBe(true);
			const { ask, answer } = startingAsk(key);
			const questions = followUpQuestions(key, ask, answer, { choices: ["A", "B"] });
			expect(templateProblems({ key: "x", title: "x", questions }), name).toEqual([]);
		}
		expect(suggestionIn(`added-${ID}`)).toBeNull();
		expect(startingAsk(`added-${ID}`).ask).toBe("");
	});

	it("only ask for approval once there's something to approve", () => {
		const approval = { ...needed, key: "approval" };
		expect(canAskFor(approval, "intake")).toBe(false);
		expect(canAskFor(approval, "review")).toBe(true);
		expect(canAskFor({ ...needed, key: "text" }, "intake")).toBe(true);
	});

	it("ask what to change only after a no", () => {
		const questions = followUpQuestions("text", "Does this sound right?", "approve");
		expect(visibleQuestions(questions, {})).toHaveLength(1);
		expect(visibleQuestions(questions, { text: "Yes" })).toHaveLength(1);
		expect(visibleQuestions(questions, { text: "Not quite" })).toHaveLength(2);
	});

	it("never accept a login that hasn't been encrypted, or repeat one", () => {
		const q = followUpQuestion("added-1", "What's your login?", "login");
		for (const value of ["hunter2", { username: "sam", password: "hunter2" }, { sent: true }])
			expect(answerSchema(q).safeParse(value).success).toBe(false);
		const sent = { value: { sent: true } as const, skipped: false };
		expect(describeAnswer(q, sent)).toEqual(["Sent to the vault"]);
		expect(itemAfter(q, sent, needed)).toEqual({ status: "received", waiting_on: "me" });
		expect(itemAfter(q, { value: null, skipped: true }, needed)).toEqual({
			status: "needed",
			waiting_on: "me"
		});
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
