import { z } from "zod";
import { BY_EMAIL, type Answer, type Answers, type AnswerValue, type Question } from "./types";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const line = z.string().trim().max(300);

// People often copy an address without the start of it
const withScheme = (text: string) =>
	!text || /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;

export function isWebLink(text: string): boolean {
	if (/\s/.test(text) || !URL.canParse(text)) return false;
	const { protocol, hostname, username } = new URL(text);
	return ["http:", "https:"].includes(protocol) && /.\../.test(hostname) && !username;
}

// What each question accepts. The server runs this on everything a form link sends
export function answerSchema(q: Question): z.ZodType {
	switch (q.type) {
		case "confirm":
			return z.strictObject(Object.fromEntries(q.fields.map((f) => [f.id, line])));
		case "choice":
			return z.enum(q.choices.map((c) => c.value));
		case "choices": {
			const item = q.addYourOwn ? line.min(1) : z.enum(q.choices.map((c) => c.value));
			return z
				.array(item)
				.min(1)
				.max(q.max ?? 40)
				.refine((list) => new Set(list).size === list.length);
		}
		case "tell":
			return z.string().trim().min(1).max(5000);
		case "link":
			return z
				.strictObject({
					url: z
						.string()
						.trim()
						.max(2000)
						.transform(withScheme)
						.refine((url) => !url || isWebLink(url)),
					instead: z.enum([BY_EMAIL, ...(q.choices ?? []).map((c) => c.value)]).nullable()
				})
				.refine((v) => !!v.url !== !!v.instead);
		case "date":
			return z.iso.date();
		// Never saved like the others, so a readable login is always refused here
		case "login":
			return z.never();
	}
}

export const isAnswered = (q: Question, value: unknown) => answerSchema(q).safeParse(value).success;

// Stored in place of a value when someone else was asked
type PassedOn = { passedTo: string };
export type AnswerRow = { question_id: string; value: unknown; skipped: boolean };

export const passedOn = (name: string): PassedOn => ({ passedTo: name });

export const readAnswers = (rows: AnswerRow[]): Answers =>
	Object.fromEntries(
		rows.map(({ question_id, value, skipped }): [string, Answer] => {
			const passedTo = (value as Partial<PassedOn> | null)?.passedTo;
			return [
				question_id,
				passedTo
					? { value: null, skipped: false, passedTo }
					: { value: value as AnswerValue, skipped }
			];
		})
	);
