// Marks notifications as seen, or clears them. Signed-in only, like every unlisted route
import { error } from "@sveltejs/kit";
import { z } from "zod";
import { clearNotifications, markSeen } from "#lib/server/notifications.ts";
import type { RequestHandler } from "./$types";

const until = z.strictObject({ until: z.iso.datetime({ offset: true }) });
const Seen = z.union([until, z.strictObject({ url: z.string().startsWith("/").max(500) })]);
const Cleared = z.union([until, z.strictObject({ id: z.uuid() })]);

async function read<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
	// Other sites can't send JSON here without the browser asking first
	if (!request.headers.get("content-type")?.startsWith("application/json"))
		error(415, "Expected JSON");
	const { data } = schema.safeParse(await request.json().catch(() => null));
	return data ?? error(400, "Something was missing");
}

// Nothing to read, or the browser would keep the request open
const saved = (ok: boolean) =>
	ok ? new Response(null, { status: 204 }) : error(500, "That didn't save");

export const POST: RequestHandler = async ({ request, locals: { supabase } }) =>
	saved(await markSeen(supabase, await read(request, Seen)));

export const DELETE: RequestHandler = async ({ request, locals: { supabase } }) =>
	saved(await clearNotifications(supabase, await read(request, Cleared)));
