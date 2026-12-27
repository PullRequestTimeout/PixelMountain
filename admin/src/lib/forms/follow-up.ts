// Short forms for things on a project's list that the first form doesn't cover. Jacob writes each question.
import { isActive, type Item, type NewItem, type Stage } from "#lib/projects.ts";
import { isWanted } from "./progress.ts";
import type { Question } from "./types.ts";

export const ANSWERS = {
	words: "A few words",
	link: "A link to files",
	yesno: "Yes or no",
	approve: "Yes, or what to change",
	pick: "One of your choices",
	task: "Done, or a call",
	login: "A login, encrypted"
} as const;
export type AnswerKind = keyof typeof ANSWERS;

// What the project page gives the items he adds
export const ADDED = "added-";
export const MAX_PICKS = 6;

// Things most websites need sooner or later, with a question ready to edit
type Suggestion = Pick<NewItem, "label" | "priority"> & { ask: string; answer: AnswerKind };
export const SUGGESTIONS: Record<string, Suggestion> = {
	photo: {
		label: "Team photo",
		priority: "launch",
		ask: "Could you send a photo of yourself?",
		answer: "link"
	},
	bio: {
		label: "Team bio",
		priority: "launch",
		ask: "What should your bio say about you?",
		answer: "words"
	},
	review: {
		label: "Permission to use a review",
		priority: "launch",
		ask: "Can we use this review on your website?",
		answer: "yesno"
	},
	facts: {
		label: "Years, figures and licences",
		priority: "launch",
		ask: "Are these facts right?",
		answer: "approve"
	},
	work: {
		label: "Past projects",
		priority: "launch",
		ask: "Could you send photos of your 3 favourite projects?",
		answer: "link"
	},
	style: {
		label: "Which look they like",
		priority: "start",
		ask: "Which of these do you like best?",
		answer: "pick"
	},
	access: {
		label: "Domain or hosting access",
		priority: "launch",
		ask: "Could you invite hello@pixelmountain.ca to your domain account?",
		answer: "task"
	},
	tools: {
		label: "Booking, newsletter and calendar",
		priority: "launch",
		ask: "What do you use for bookings, newsletters or your calendar?",
		answer: "words"
	},
	events: {
		label: "Descriptions of events or services",
		priority: "launch",
		ask: "What should people know about this before they book?",
		answer: "words"
	},
	video: {
		label: "Video",
		priority: "nice",
		ask: "Do you have a video we can use?",
		answer: "link"
	},
	products: {
		label: "Products and prices",
		priority: "launch",
		ask: "Could you send your list of products and prices?",
		answer: "link"
	},
	shipping: {
		label: "Shipping and returns",
		priority: "launch",
		ask: "How do you handle shipping and returns?",
		answer: "words"
	},
	legal: {
		label: "Legal business name",
		priority: "launch",
		ask: "What's your business's full legal name?",
		answer: "words"
	},
	policies: {
		label: "Privacy policy and terms",
		priority: "launch",
		ask: "Does this look right to you?",
		answer: "approve"
	}
};

// On the starting list, but never in the first form, because Jacob has to do something first
const LATER: Record<string, { ask: string; answer: AnswerKind }> = {
	text: { ask: "Does this sound right?", answer: "approve" },
	approval: { ask: "Are you happy with your new website?", answer: "approve" }
};

export const suggestedKey = (suggestion: string, id: string) => `${ADDED}${suggestion}-${id}`;
export const suggestionIn = (key: string) => {
	const name = key.match(/^added-([a-z]+)-[0-9a-f]{8}-/)?.[1];
	return name && Object.hasOwn(SUGGESTIONS, name) ? name : null;
};

// What the question starts as
export function startingAsk(key: string): { ask: string; answer: AnswerKind } {
	const name = suggestionIn(key);
	return (name ? SUGGESTIONS[name] : LATER[key]) ?? { ask: "", answer: "words" };
}

export const canAskFor = (
	item: Pick<Item, "key" | "status" | "waiting_on">,
	stage: Stage = "building"
) =>
	isWanted(item) &&
	(item.key.startsWith(ADDED) ||
		item.key === "text" ||
		// There's nothing to approve until it's been built
		(item.key === "approval" && isActive({ stage }) && stage !== "intake"));

export type Extras = { look?: string; choices?: string[] };

const choices = (...labels: string[]) => labels.map((label) => ({ value: label, label }));
const NOT_QUITE = "Not quite";

// The question's id is the item's key, which is how its answer finds the item
export function followUpQuestion(
	key: string,
	ask: string,
	answer: AnswerKind,
	{ look, choices: picks = [] }: Extras = {}
): Question {
	const base = { id: key, ask, ...(look && { look }) };
	switch (answer) {
		case "link":
			return { ...base, type: "link", label: "Link to your files" };
		case "yesno":
			return { ...base, type: "choice", choices: choices("Yes", "No") };
		case "approve":
			return { ...base, type: "choice", choices: choices("Yes", NOT_QUITE) };
		case "pick":
			return { ...base, type: "choice", choices: choices(...picks) };
		case "task":
			return { ...base, type: "choice", choices: choices("Done", "Let's do it on a call") };
		case "login":
			return { ...base, type: "login", skip: "I'd rather do this on a call" };
		default:
			return { ...base, type: "tell" };
	}
}

// Everything one item asks. Saying "Not quite" leads to a second question
export function followUpQuestions(...given: Parameters<typeof followUpQuestion>): Question[] {
	const [key, , answer] = given;
	const question = followUpQuestion(...given);
	if (answer !== "approve") return [question];
	return [
		question,
		{
			id: `${key}-change`,
			type: "tell",
			ask: "What would you change?",
			when: { question: key, is: [NOT_QUITE] }
		}
	];
}
