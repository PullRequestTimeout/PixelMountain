// Limits tries at signing in. Nobody is signed in yet, so this uses the key that bypasses the database
// rules, and only to run the two functions that count tries.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from "$app/env/private";
import { LIMITS, networkOf, type Limit } from "./limits.ts";

const database = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

const keyFor = (limit: Limit, who: string) =>
	`${limit}:${limit === "password" ? networkOf(who) : who}`;

// Counts a try before it's checked, so many at once can't slip through. Returns what to show if it
// isn't allowed, or null. If tries can't be counted, nobody gets in
export async function refuseAttempt(limit: Limit, who: string): Promise<string | null> {
	const { most, minutes, message } = LIMITS[limit];
	const { data, error } = await database.rpc("count_attempt", {
		for_key: keyFor(limit, who),
		most,
		minutes
	});
	if (!error) return data === true ? null : message;
	// PGRST202 means supabase/migrations/0003_sign_in_limit.sql hasn't been run
	console.error("Sign-in tries couldn't be counted:", error.code);
	return "Something went wrong. Please try again.";
}

export async function clearAttempts(limit: Limit, who: string) {
	const { error } = await database.rpc("clear_attempts", { for_key: keyFor(limit, who) });
	if (error) console.error("Sign-in tries couldn't be cleared:", error.code);
}
