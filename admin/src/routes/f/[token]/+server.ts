import { error, json } from "@sveltejs/kit";
import { z } from "zod";
import { findForm, finishForm, passOn, saveAnswer, saveLogin } from "#lib/server/client-form.ts";
import type { RequestHandler } from "./$types";

const MAX_BYTES = 50_000;
const id = z.string().min(1).max(100);
const Body = z.discriminatedUnion("do", [
	z.strictObject({ do: z.literal("save"), question: id, value: z.unknown(), skipped: z.boolean() }),
	z.strictObject({
		do: z.literal("pass"),
		question: id,
		person: z.strictObject({
			name: z.string().max(100),
			phone: z.string().max(40),
			email: z.string().max(300)
		})
	}),
	// Already encrypted by their browser
	z.strictObject({ do: z.literal("login"), question: id, sealed: z.string().max(20_000) }),
	z.strictObject({ do: z.literal("finish") })
]);

export const POST: RequestHandler = async ({ request, params }) => {
	// Other sites can't send JSON here without the browser asking first
	if (!request.headers.get("content-type")?.startsWith("application/json"))
		error(415, "Expected JSON");
	const text = await request.text();
	if (text.length > MAX_BYTES) error(413, "That's too long");
	let sent: unknown;
	try {
		sent = JSON.parse(text);
	} catch {
		error(400, "Expected JSON");
	}
	const { data: body } = Body.safeParse(sent);
	if (!body) error(400, "Something was missing");

	const form = await findForm(params.token);
	if (form.status === "done") {
		// A second try, after the first one's reply was lost
		if (body.do === "finish") return json({});
		error(410, "This form is finished");
	}
	if (body.do === "save") await saveAnswer(form, body.question, body.value, body.skipped);
	else if (body.do === "login") await saveLogin(form, body.question, body.sealed);
	else if (body.do === "pass") await passOn(form, body.question, body.person);
	else await finishForm(form);
	return json({});
};
