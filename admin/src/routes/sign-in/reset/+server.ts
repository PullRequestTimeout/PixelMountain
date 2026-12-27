// Where the link in a password reset email lands. It counts as the password only: the two-factor code is
// still asked for, and then the new password is chosen on the account page
import { redirect } from "@sveltejs/kit";
import { rememberPage } from "#lib/server/next-page.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ url, locals, cookies }) => {
	const code = url.searchParams.get("code");
	// Only works in the browser that asked for it, which holds the other half
	const { error } = code
		? await locals.supabase.auth.exchangeCodeForSession(code)
		: { error: { code: "missing", name: "" } };
	if (error) {
		console.error("A password reset link failed:", error.code ?? error.name);
		redirect(303, "/sign-in/forgot?expired");
	}
	rememberPage(cookies, "/account");
	redirect(303, "/sign-in/code");
};
