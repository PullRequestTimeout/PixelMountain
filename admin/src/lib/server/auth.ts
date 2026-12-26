import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { error, type RequestEvent } from "@sveltejs/kit";
import { dev } from "$app/env";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "$app/env/private";
import { accessFor } from "./access.ts";
import { clearAttempts, refuseAttempt } from "./attempts.ts";

const WEEK = 7 * 24 * 60 * 60;

// Fills in event.locals. A new client each time, because it holds the visitor's session
export async function loadAccess(event: RequestEvent) {
	const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
		// Scripts on the page can't read the session
		cookieOptions: { path: "/", httpOnly: true, secure: !dev, sameSite: "lax" },
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookies) => {
				// The library always asks for 400 days, or 0 to delete
				for (const { name, value, options } of cookies)
					event.cookies.set(name, value, {
						...options,
						path: "/",
						maxAge: options.maxAge === 0 ? 0 : WEEK
					});
			}
		}
	});
	event.locals.supabase = supabase;
	event.locals.user = null;
	event.locals.access = "signed_out";

	// Asks Supabase each time, so signing out everywhere takes effect straight away
	const { data, error: problem } = await supabase.auth.getUser();
	if (problem && isAuthRetryableFetchError(problem)) error(503, "Couldn't reach Supabase");
	if (!data.user) return;
	const { data: token } = await supabase.auth.getClaims();
	if (!token) return;
	event.locals.user = data.user;
	event.locals.access = accessFor(token.claims, data.user.factors, new Date());
}

// Finishes sign-in. Returns what went wrong, or null
export async function confirmCode(
	{ locals, request }: RequestEvent,
	factorId: string,
	entered: FormDataEntryValue | null
): Promise<string | null> {
	const code = String(entered ?? "").replace(/\s/g, "");
	if (!/^\d{6}$/.test(code)) return "Enter the 6 digits from your authenticator app.";

	const { supabase, user } = locals;
	if (!user) return "Please sign in again.";
	const blocked = await refuseAttempt("code", user.id);
	if (blocked) return blocked;
	const { error: problem } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
	if (problem) {
		if (problem.status === 429) return TOO_MANY;
		if (problem.code === "mfa_verification_failed")
			return "That code didn't work. Try the newest one in your app.";
		console.error("Two-factor check failed:", problem.code ?? problem.name);
		return "Something went wrong. Please try again.";
	}

	await clearAttempts("code", user.id);

	// Only the owner can write to the log, so this also turns away any other account
	const { error: refused } = await supabase.from("activity").insert({
		kind: "sign_in",
		detail: { device: (request.headers.get("user-agent") ?? "").slice(0, 300) }
	});
	if (!refused) return null;
	console.error("Sign-in couldn't be recorded:", refused.code);
	await supabase.auth.signOut({ scope: "local" });
	return refused.code === "42501"
		? "This account isn't allowed in."
		: "Something went wrong. Please sign in again.";
}

// When Supabase's own limit is reached
export const TOO_MANY = "Too many tries. Wait a few minutes, then try again.";
