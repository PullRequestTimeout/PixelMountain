export type Choice = { value: string; label: string };

type Base = {
	id: string;
	// What the client reads. Plain words, one idea
	ask: string;
	example?: string;
	// Replaces "Not sure, Jacob can sort it out" where another way out reads better
	skip?: string;
	// Only asked when an earlier answer matches
	when?: { question: string; is: string[] };
};

export type Question = Base &
	(
		| { type: "confirm"; fields: { id: string; label: string; input?: "text" | "tel" | "email" }[] }
		| { type: "choice"; choices: Choice[] }
		| { type: "choices"; choices: Choice[]; ticked?: string[]; max?: number; addYourOwn?: boolean }
		// Answered by typing or with a voice note
		| { type: "tell" }
		| { type: "upload"; accept: "images" | "any"; max: number; choices?: Choice[] }
		| { type: "date" }
	);

export type FormTemplate = { key: string; title: string; first?: boolean; questions: Question[] };

export const MAX_FIRST = 8;
export const MAX_FOLLOW_UP = 3;
export const MAX_ASK_WORDS = 14;
export const MAX_MESSAGE_WORDS = 50;

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

// Keeps forms easy. Run by the tests on built-in templates, and before a custom one can be saved
export function templateProblems(template: FormTemplate): string[] {
	const problems: string[] = [];
	const limit = template.first ? MAX_FIRST : MAX_FOLLOW_UP;
	if (!template.questions.length) problems.push("Add a question.");
	if (template.questions.length > limit) problems.push(`Keep it to ${limit} questions.`);
	const seen = new Set<string>();
	for (const q of template.questions) {
		if (seen.has(q.id)) problems.push(`"${q.id}" is used twice.`);
		if (q.when && !seen.has(q.when.question))
			problems.push(`"${q.ask}" depends on a question that isn't before it.`);
		if (countWords(q.ask) > MAX_ASK_WORDS) problems.push(`Shorten "${q.ask}"`);
		seen.add(q.id);
	}
	return problems;
}

export function visibleQuestions(questions: Question[], answers: Record<string, unknown>) {
	return questions.filter(({ when }) => {
		if (!when) return true;
		const answer = answers[when.question];
		return (Array.isArray(answer) ? answer : [answer]).some((a) => when.is.includes(String(a)));
	});
}

// Answers as saved, one shape per question type
export type StoredFile = { id: string; name: string };
export type AnswerValue =
	| Record<string, string> // confirm
	| string // choice, date
	| string[] // choices
	| { text: string; voice: StoredFile | null } // tell
	| { files: StoredFile[]; instead: string | null } // upload
	| null;
export type Answer = { value: AnswerValue; skipped: boolean; passedTo?: string };
export type Answers = Record<string, Answer>;

export type PassOn = { name: string; phone: string; email: string };

// Where the form saves to. The preview keeps everything in the page; the real one calls the server
export type FormHost = {
	save: (questionId: string, answer: Answer) => Promise<void>;
	upload: (questionId: string, file: File) => Promise<StoredFile>;
	removeFile: (questionId: string, fileId: string) => Promise<void>;
	passOn: (questionId: string, person: PassOn) => Promise<void>;
	finish: () => Promise<void>;
};

export const plainValues = (answers: Answers): Record<string, unknown> =>
	Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, a.skipped ? null : a.value]));
