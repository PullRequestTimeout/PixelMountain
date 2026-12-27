// Turns notifications on or off for one of Jacob's devices. Signed-in only, like every unlisted route
import { error } from "@sveltejs/kit";
import { z } from "zod";
import { announce } from "#lib/server/notifications.ts";
import { notify } from "#lib/server/push.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import type { RequestHandler } from "./$types";

const endpoint = z.url({ protocol: /^https$/ }).max(2000);
const Body = z.discriminatedUnion("do", [
	z.strictObject({
		do: z.literal("on"),
		endpoint,
		keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) })
	}),
	z.strictObject({ do: z.literal("off"), endpoint }),
	z.strictObject({ do: z.literal("test") })
]);

export const POST: RequestHandler = async ({ request, locals: { supabase } }) => {
	// Other sites can't send JSON here without the browser asking first
	if (!request.headers.get("content-type")?.startsWith("application/json"))
		error(415, "Expected JSON");
	const { data: body } = Body.safeParse(await request.json().catch(() => null));
	if (!body) error(400, "Something was missing");
	if (body.do === "test") {
		// Listed under the bell like a real one. Only the latest test is kept
		const key = "test";
		const { error: problem } = await supabase.from("notifications").delete().eq("key", key);
		if (problem) console.error("Couldn't clear the last test:", problem.code);
		const reached = await announce(
			supabase,
			{
				key,
				client_id: null,
				title: "Notifications are working",
				body: "You'll be asked here before any reminder goes out.",
				// Not just "/account", or opening it would mark this as seen before the bell showed it
				url: "/account#notifications"
			},
			(notice) => notify(supabase, pushKeys, notice)
		);
		if (!reached) error(502, "It didn't arrive");
		return new Response(null, { status: 204 });
	}
	const { error: problem } =
		body.do === "on"
			? await supabase
					.from("push_subscriptions")
					.upsert({ endpoint: body.endpoint, keys: body.keys }, { onConflict: "endpoint" })
			: await supabase.from("push_subscriptions").delete().eq("endpoint", body.endpoint);
	if (problem) {
		console.error("Saving a device failed:", problem.code);
		error(500, "That didn't save");
	}
	return new Response(null, { status: 204 });
};
