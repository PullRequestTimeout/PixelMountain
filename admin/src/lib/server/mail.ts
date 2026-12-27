// The mailbox's settings, and whether it can be used
import { dev } from "$app/env";
import { MAIL_API_URL, MAIL_PASSWORD, MAIL_USER } from "$app/env/private";
import { accountFor, readHeaders, sendLetter, type Letter } from "./mailbox.ts";

export const mailbox = MAIL_USER && MAIL_PASSWORD ? accountFor(MAIL_USER, MAIL_PASSWORD) : null;

// The local app shares the live database, so a real person could be emailed by mistake
export const mailboxProblem = !mailbox
	? "Your mailbox isn't connected yet. Add MAIL_USER and MAIL_PASSWORD in Netlify."
	: dev && !MAIL_API_URL
		? "Emails only go out from the live admin, not this computer."
		: null;

export async function send(letter: Letter): Promise<string> {
	if (mailboxProblem || !mailbox) throw new Error("The mailbox can't be used");
	if (!MAIL_API_URL) return sendLetter(mailbox, letter);
	const reply = await fetch(`${MAIL_API_URL}/mailbox/send`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(letter)
	});
	return ((await reply.json()) as { id: string }).id;
}

export const readMail = (since: Date) => (mailbox ? readHeaders(mailbox, since) : null);
