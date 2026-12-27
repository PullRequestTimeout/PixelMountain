// How a client's form is split into screens. Worked out from the questions each time instead of being
// saved with them, so links that are already out there get it too
import type { AnswerValue, Question } from "./types.ts";

export const MAX_FIELDS = 3;

// A part is a question, or some of the fields of one that has several. `label` can be empty
export type FormStage = { label: string; title: string; parts: Question[] };

type Plan = { label: string; title: string; asks: string[]; fields?: string[] };
const INTAKE: Plan[] = [
	{
		label: "Contact",
		title: "Your contact details",
		asks: ["details"],
		fields: ["name", "phone", "email"]
	},
	{
		label: "Business",
		title: "About your business",
		asks: ["details", "services"],
		fields: ["address", "hours"]
	},
	{ label: "Website", title: "About your website", asks: ["domain", "goal", "pages"] },
	{ label: "Files", title: "Your logo and photos", asks: ["logo", "photos"] },
	{ label: "Timing", title: "When you need it", asks: ["deadline"] }
];

// How many things there are to fill in
export function fieldsIn(q: Question): number {
	if (q.type === "confirm") return q.fields.length;
	// A username, a password and a note
	return q.type === "login" ? 3 : 1;
}

export function stagesFor(questions: Question[]): FormStage[] {
	const planned = INTAKE.map(({ label, title, asks, fields }) => ({
		label,
		title,
		parts: asks.flatMap((id): Question[] => {
			const q = questions.find((one) => one.id === id);
			if (q?.type !== "confirm") return q ? [q] : [];
			return [{ ...q, fields: q.fields.filter((f) => fields?.includes(f.id)) }];
		})
	})).filter((stage) => stage.parts.length);

	const known = new Set(INTAKE.flatMap((stage) => stage.asks));
	const others: Question[][] = [];
	let room = 0;
	for (const q of questions.filter((one) => !known.has(one.id) && !one.when)) {
		// What an answer leads to stays on the same screen
		const group = [q, ...questions.filter((one) => one.when?.question === q.id)];
		const size = group.reduce((sum, one) => sum + fieldsIn(one), 0);
		if (size > room) {
			others.push([]);
			room = MAX_FIELDS;
		}
		others.at(-1)!.push(...group);
		room -= size;
	}
	// These could be about anything, so their steps only have numbers
	return [
		...planned,
		...others.map((parts, i) => ({
			label: "",
			title:
				others.length > 1 && !planned.length
					? `Step ${i + 1} of ${others.length}`
					: "A few questions",
			parts
		}))
	];
}

// Whether any of these belong to the first form
export const isIntake = (questions: Question[]) =>
	questions.some((q) => INTAKE.some((stage) => stage.asks.includes(q.id)));

// A screen that only asks one thing uses the question as its heading
export function headingFor({ title, parts }: FormStage): { title: string; lone?: string } {
	const asked = parts.filter((q) => !q.when);
	return asked.length === 1 && asked[0].type !== "confirm"
		? { title: asked[0].ask, lone: asked[0].id }
		: { title };
}

// Left empty, which hands the question to Jacob
export function isBlank(value: AnswerValue): boolean {
	if (value === null) return true;
	if (typeof value === "string") return !value.trim();
	if (Array.isArray(value)) return !value.length;
	if ("url" in value)
		return !(value.url as string).trim() && !("instead" in value && value.instead);
	return Object.values(value).every((v) => typeof v === "string" && !v.trim());
}
