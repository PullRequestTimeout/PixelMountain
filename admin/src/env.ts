import { defineEnvVars } from "@sveltejs/kit/env";
import { z } from "zod";

// None of these are public: the browser never talks to Supabase itself
export const variables = defineEnvVars({
	SUPABASE_URL: { schema: z.url(), description: "The Supabase project's base URL" },
	SUPABASE_PUBLISHABLE_KEY: {
		schema: z.string().min(1),
		description: "Used with the owner's session, so the database rules apply"
	},
	SUPABASE_SECRET_KEY: {
		schema: z.string().min(1),
		description:
			"Bypasses the database rules. Only for client form links and counting sign-in tries"
	},
	FORM_LINK_SECRET: {
		schema: z.string().min(32),
		description:
			"Client form links are made from this. Changing it means links can't be shown again"
	}
});
