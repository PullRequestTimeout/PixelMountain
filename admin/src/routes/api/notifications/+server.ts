// Marks notifications as seen. Signed-in only, like every unlisted route
import { error } from "@sveltejs/kit";
import { z } from "zod";
import { markSeen } from "#lib/server/notifications.ts";
import type { RequestHandler } from "./$types";

const Body = z.union([
	z.strictObject({ until: z.iso.datetime({ offset: true }) }),
	z.strictObject({ url: z.string().startsWith("/").max(500) })
]);

export const POST: RequestHandler = async ({ request, locals: { supabase } }) => {
	// Other sites can't send JSON here without the browser asking first
	if (!request.headers.get("content-type")?.startsWith("application/json"))
		error(415, "Expected JSON");
	const { data: body } = Body.safeParse(await request.json().catch(() => null));
	if (!body) error(400, "Something was missing");
	if (!(await markSeen(supabase, body))) error(500, "That didn't save");
	// Nothing to read, or the browser would keep the request open
	return new Response(null, { status: 204 });
};
