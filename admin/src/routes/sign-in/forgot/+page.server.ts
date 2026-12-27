import { fail } from "@sveltejs/kit";
import { z } from "zod";
import { refuseAttempt } from "#lib/server/attempts.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ url }) => ({ expired: url.searchParams.has("expired") });

const Email = z.email().max(320);

export const actions: Actions = {
	default: async ({ request, locals, url, getClientAddress }) => {
		const email = String((await request.formData()).get("email") ?? "").trim();
		if (!Email.safeParse(email).success)
			return fail(400, { email, problem: "Enter your email address." });
		const blocked = await refuseAttempt("reset", getClientAddress());
		if (blocked) return fail(429, { email, problem: blocked });
		const { error } = await locals.supabase.auth.resetPasswordForEmail(email, {
			redirectTo: `${url.origin}/sign-in/reset`
		});
		// Only logged, and the same is shown either way, so nobody can find out which address has an account
		if (error) console.error("A password reset wasn't sent:", error.code ?? error.name);
		return { sent: true };
	}
};
