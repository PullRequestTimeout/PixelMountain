// A mail app's own unsubscribe button, by way of netlify/functions/unsubscribe.ts
import { error } from "@sveltejs/kit";
import { z } from "zod";
import { setEmailsOff } from "#lib/server/unsubscribe-link.ts";
import type { RequestHandler } from "./$types";

const Body = z.object({ token: z.string().max(200) });

export const POST: RequestHandler = async ({ request }) => {
	const { data } = Body.safeParse(await request.json().catch(() => null));
	if (!data) error(400, "Bad request");
	await setEmailsOff(data.token, ["all"]);
	return new Response(null, { status: 204 });
};
