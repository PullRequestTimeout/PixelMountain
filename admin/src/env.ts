import { defineEnvVars } from "@sveltejs/kit/env";
import { z } from "zod";

// None of these are public: the browser never talks to Supabase itself
export const variables = defineEnvVars({
	SUPABASE_URL: { schema: z.url(), description: "The Supabase project's base URL" },
	SUPABASE_PUBLISHABLE_KEY: {
		schema: z.string().min(1),
		description: "Used with the owner's session, so the database rules apply"
	}
});
