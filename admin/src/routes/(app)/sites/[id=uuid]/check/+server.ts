import { json } from "@sveltejs/kit";
import { checkSecurity } from "#lib/server/site-care.ts";
import { tools } from "#lib/server/site-tools.ts";
import type { RequestHandler } from "./$types";

// One site per request, so running them all can't take longer than a request is allowed
export const POST: RequestHandler = async ({ params, locals: { supabase } }) => {
	const problem = await checkSecurity(supabase, params.id, new Date(), tools);
	return problem ? json({ problem }, { status: 500 }) : new Response(null, { status: 204 });
};
