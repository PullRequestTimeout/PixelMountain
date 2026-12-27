import { fail, redirect } from "@sveltejs/kit";
import { verifiedFactor } from "#lib/server/access.ts";
import { confirmCode } from "#lib/server/auth.ts";
import { takePage } from "#lib/server/next-page.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
	default: async (event) => {
		const factor = verifiedFactor(event.locals.user?.factors);
		if (!factor) redirect(303, "/sign-in");
		const form = await event.request.formData();
		const problem = await confirmCode(event, factor.id, form.get("code"));
		if (problem) return fail(400, { problem });
		redirect(303, takePage(event.cookies));
	}
};
