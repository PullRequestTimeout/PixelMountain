import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import type { Activity } from "#lib/projects.ts";
import { deviceName } from "#lib/device.ts";
import { confirmAgain } from "#lib/server/auth.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import { must, read, record } from "#lib/server/records.ts";
import type { Actions, PageServerLoad } from "./$types";

const KINDS = ["sign_in", "password_changed", "vault_created", "vault_deleted", "login_opened"];

export const load: PageServerLoad = async ({ locals: { supabase, confirmed } }) => {
	const events = must(
		await supabase
			.from("activity")
			.select("id, kind, detail, created_at")
			.in("kind", KINDS)
			.order("id", { ascending: false })
			.limit(20)
			.overrideTypes<Activity[], { merge: false }>()
	);
	return {
		confirmed,
		pushKey: pushKeys?.publicKey ?? null,
		events: events.map(({ detail, ...event }) => ({
			...event,
			detail,
			device: detail.device ? deviceName(detail.device) : ""
		}))
	};
};

const Password = z
	.object({
		password: z
			.string()
			.min(12, "Use at least 12 characters.")
			// The most Supabase reads
			.refine((text) => Buffer.byteLength(text) <= 72, "Use 72 characters at most."),
		again: z.string()
	})
	.refine((f) => f.password === f.again, "The two don't match.");

const PROBLEMS: Record<string, string> = {
	same_password: "That's already your password.",
	weak_password: "That password is too easy to guess. Try a longer one.",
	reauthentication_needed: "Sign out and in again, then change it within a few minutes.",
	insufficient_aal: "Sign out and in again, then change it within a few minutes."
};

export const actions: Actions = {
	code: async (event) => {
		const problem = await confirmAgain(event);
		if (problem) return fail(400, { problem });
		redirect(303, "/account");
	},

	password: async ({ request, locals: { supabase, confirmed } }) => {
		if (!confirmed)
			return fail(403, {
				problem: "It's been a while since your last code. Reload the page and enter a new one."
			});
		const { fields, invalid } = await read(request, Password);
		if (invalid) return invalid;
		const { error } = await supabase.auth.updateUser({ password: fields.password });
		if (error) {
			console.error("Changing the password failed:", error.code ?? error.name);
			return fail(400, {
				problem: PROBLEMS[error.code ?? ""] ?? "That didn't save. Please try again."
			});
		}
		await record(supabase, { kind: "password_changed" });
		// Anyone who got in with the old one
		const { error: still } = await supabase.auth.signOut({ scope: "others" });
		if (still) {
			console.error("Signing out other devices failed:", still.code ?? still.name);
			return fail(502, {
				problem:
					"Your password is changed, but other devices are still signed in. Sign out everywhere."
			});
		}
	}
};
