// Short forms for things Jacob added to a project's list himself. He writes each question.
import type { Item } from "#lib/projects.ts";
import { isWanted } from "./progress.ts";
import type { Question } from "./types.ts";

export const ANSWERS = {
	words: "A few words",
	link: "A link to files",
	yesno: "Yes or no"
} as const;
export type AnswerKind = keyof typeof ANSWERS;

// What the project page gives the items he adds. The rest have questions of their own
export const ADDED = "added-";

export const canAskFor = (item: Pick<Item, "key" | "status" | "waiting_on">) =>
	item.key.startsWith(ADDED) && isWanted(item);

// The question's id is the item's key, which is how its answer finds the item
export function followUpQuestion(key: string, ask: string, answer: AnswerKind): Question {
	const base = { id: key, ask };
	if (answer === "link") return { ...base, type: "link", label: "Link to your files" };
	if (answer === "yesno")
		return { ...base, type: "choice", choices: ["Yes", "No"].map((v) => ({ value: v, label: v })) };
	return { ...base, type: "tell" };
}
