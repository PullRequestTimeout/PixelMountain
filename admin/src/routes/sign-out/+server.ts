import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, locals }) => {
	const everywhere = (await request.formData()).get("everywhere") === "yes";
	const { error } = await locals.supabase.auth.signOut({ scope: everywhere ? "global" : "local" });
	// Not swallowed: they'd otherwise believe their other devices were signed out
	if (error && everywhere) {
		console.error("Signing out everywhere failed:", error.code ?? error.name);
		return new Response("Couldn't sign out everywhere. Go back and try again.", { status: 502 });
	}
	redirect(303, "/sign-in");
};
