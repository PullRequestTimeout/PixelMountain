// What an email to a lead looks like: plain text, as if he'd typed it, with what the law requires at the
// end. Pure, so the admin can show exactly what's copied
import { ADDRESS, SITE } from "./email-html.ts";
import { SIGN_OFF } from "./messages.ts";

export const outreachText = (body: string, unsubscribe: string) =>
	[
		body.trim().replace(/\r\n?/g, "\n"),
		`${SIGN_OFF}\n${SITE}\n${ADDRESS}`,
		`Don't want emails from me? ${unsubscribe}`
	].join("\n\n");
