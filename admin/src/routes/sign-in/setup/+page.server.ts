import { fail, redirect } from "@sveltejs/kit";
import { confirmCode } from "#lib/server/auth.ts";
import { takePage } from "#lib/server/next-page.ts";
import type { Actions } from "./$types";

// The hook only lets someone with no working two-factor reach these
export const actions: Actions = {
	start: async ({ locals }) => {
		const { mfa } = locals.supabase.auth;
		// Clears any setup that was started and not finished
		for (const factor of locals.user?.factors ?? [])
			if (factor.status !== "verified") await mfa.unenroll({ factorId: factor.id });

		const { data, error } = await mfa.enroll({
			factorType: "totp",
			friendlyName: "Authenticator app",
			issuer: "Pixel Mountain admin"
		});
		if (error) {
			console.error("Two-factor setup failed:", error.code ?? error.name);
			return fail(500, { problem: "Something went wrong. Please try again." });
		}
		return { qr: data.totp.qr_code, secret: data.totp.secret };
	},

	confirm: async (event) => {
		const factor = event.locals.user?.factors?.find(
			(f) => f.factor_type === "totp" && f.status !== "verified"
		);
		if (!factor) return fail(400, { problem: "Please start the setup again." });
		const form = await event.request.formData();
		const problem = await confirmCode(event, factor.id, form.get("code"));
		if (problem) return fail(400, { problem });
		redirect(303, takePage(event.cookies));
	}
};
