import { z } from "zod";
import type { Question } from "./types";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_VOICE_SECONDS = 180;

const line = z.string().trim().max(300);
const file = z.strictObject({ id: z.uuid(), name: z.string().min(1).max(255) });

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
			return z
				.strictObject({ text: z.string().trim().max(5000), voice: file.nullable() })
				.refine((v) => v.text || v.voice);
		case "upload":
			return z
				.strictObject({
					files: z.array(file).max(q.max),
					instead: q.choices ? z.enum(q.choices.map((c) => c.value)).nullable() : z.null()
				})
				.refine((v) => v.files.length || v.instead);
		case "date":
			return z.iso.date();
	}
}

export const isAnswered = (q: Question, value: unknown) => answerSchema(q).safeParse(value).success;

// Checked here and again on the server, which also looks at the file's contents
export function fileProblem(q: Question, f: { type: string; size: number; name: string }) {
	if (q.type === "upload" && q.accept === "images" && !f.type.startsWith("image/"))
		return `${f.name} isn't a photo.`;
	if (f.size > MAX_FILE_BYTES) return `${f.name} is too big. You can email it to Jacob instead.`;
	if (!f.size) return `${f.name} is empty.`;
	return null;
}
