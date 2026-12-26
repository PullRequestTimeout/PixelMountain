import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { clearAttempts, refuseAttempt } from "#lib/server/attempts.ts";
import { TOO_MANY } from "#lib/server/auth.ts";
import type { Actions } from "./$types";

const Fields = z.object({ email: z.email().max(320), password: z.string().min(1).max(200) });

export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		const form = await request.formData();
		const email = String(form.get("email") ?? "").trim();
		const fields = Fields.safeParse({ email, password: form.get("password") });
		if (!fields.success) return fail(400, { email, problem: "Enter your email and password." });

		const address = getClientAddress();
		const blocked = await refuseAttempt("password", address);
		if (blocked) return fail(429, { email, problem: blocked });

		const { error } = await locals.supabase.auth.signInWithPassword(fields.data);
		if (error) {
			if (error.status === 429) return fail(429, { email, problem: TOO_MANY });
			if (error.code === "invalid_credentials")
				return fail(400, { email, problem: "That email or password isn't right." });
			console.error("Password check failed:", error.code ?? error.name);
			return fail(500, { email, problem: "Something went wrong. Please try again." });
		}
		await clearAttempts("password", address);
		// The hook sends them on to setup instead if two-factor isn't set up yet
		redirect(303, "/sign-in/code");
	}
};
