// Sets up the vault, and hands over an encrypted login to be unlocked in Jacob's browser. Signed-in only,
// like every unlisted route, and it also needs a two-factor code from the last few minutes
import { error, json } from "@sveltejs/kit";
import { z } from "zod";
import { notify } from "#lib/server/push.ts";
import { pushKeys } from "#lib/server/push-keys.ts";
import { record } from "#lib/server/records.ts";
import { isRecipient, isSealed, openLogin } from "#lib/server/vault-store.ts";
import type { RequestHandler } from "./$types";

const Body = z.discriminatedUnion("do", [
	z.strictObject({
		do: z.literal("create"),
		recipient: z.string().refine(isRecipient),
		wrappedIdentity: z.string().refine(isSealed)
	}),
	z.strictObject({ do: z.literal("open"), id: z.uuid() })
]);

export const POST: RequestHandler = async ({ request, locals: { supabase, confirmed } }) => {
	// Other sites can't send JSON here without the browser asking first
	if (!request.headers.get("content-type")?.startsWith("application/json"))
		error(415, "Expected JSON");
	const { data: body } = Body.safeParse(await request.json().catch(() => null));
	if (!body) error(400, "Something was missing");
	if (!confirmed) error(403, "Enter a new code first");

	if (body.do === "create") {
		// Never replaces one, because logins sent with the old key couldn't be opened any more
		const { error: problem } = await supabase
			.from("vault_key")
			.insert({ recipient: body.recipient, wrapped_identity: body.wrappedIdentity });
		if (problem?.code === "23505") error(409, "There's already a vault");
		if (problem) {
			console.error("Setting up the vault failed:", problem.code);
			error(500, "That didn't save");
		}
		await record(supabase, { kind: "vault_created" });
		return new Response(null, { status: 204 });
	}
	const opened = await openLogin(
		supabase,
		body.id,
		request.headers.get("user-agent") ?? "",
		new Date(),
		(notice) => notify(supabase, pushKeys, notice, { timeout: 3000 })
	);
	if (!opened) error(404, "This isn't here any more");
	return json(opened);
};
