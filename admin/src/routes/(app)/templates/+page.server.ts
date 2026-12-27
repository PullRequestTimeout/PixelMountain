import { fail } from "@sveltejs/kit";
import { z } from "zod";
import { must, read, refused, required } from "#lib/server/records.ts";
import { TEMPLATE_KEYS, TEMPLATES, unknownBlank, type Words } from "#lib/templates.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const saved = must(
		await supabase
			.from("email_templates")
			.select("key, subject, body")
			.overrideTypes<(Words & { key: string })[], { merge: false }>()
	);
	return {
		templates: TEMPLATE_KEYS.map((key) => {
			const { label, about, ...words } = TEMPLATES[key];
			const own = saved.find((t) => t.key === key);
			return { key, label, about, ...words, ...own, changed: !!own };
		})
	};
};

const Key = z.object({ key: z.enum(TEMPLATE_KEYS) });
const Template = Key.extend({
	subject: required("Write a subject.").transform((text) => text.replace(/\s+/g, " ")),
	body: required("Write a message.", 2000)
});

export const actions: Actions = {
	save: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Template);
		if (invalid) return invalid;
		const wrong = unknownBlank(fields);
		if (wrong) return fail(400, { problem: `Nothing can fill in ${wrong}. Check the list above.` });
		return (
			refused(await supabase.from("email_templates").upsert(fields, { onConflict: "key" })) ??
			undefined
		);
	},

	reset: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, Key);
		if (invalid) return invalid;
		return (
			refused(await supabase.from("email_templates").delete().eq("key", fields.key)) ?? undefined
		);
	}
};
