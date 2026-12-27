// Sends the emails clients get, with Resend. forms/email-html.ts has what they look like.
import { dev } from "$app/env";
import { RESEND_API_KEY, RESEND_API_URL } from "$app/env/private";
import { OFFICE_EMAIL, type OutgoingEmail } from "#lib/forms/messages.ts";
import { emailHtml, emailText, unsubscribeHeaders } from "#lib/forms/email-html.ts";

// The local app shares the live database, so a real client could be emailed by mistake
export const emailProblem = !RESEND_API_KEY
	? "Email isn't set up yet. Add RESEND_API_KEY."
	: dev && !RESEND_API_URL
		? "Emails only go out from the live admin, not this computer."
		: null;

// Returns what to show if it wasn't sent, or null. The key stops a second try sending it twice
export async function sendEmail(
	to: string,
	email: OutgoingEmail,
	key: string
): Promise<string | null> {
	if (emailProblem) return emailProblem;
	try {
		const response = await fetch(`${RESEND_API_URL || "https://api.resend.com"}/emails`, {
			method: "POST",
			headers: {
				authorization: `Bearer ${RESEND_API_KEY}`,
				"content-type": "application/json",
				"idempotency-key": key
			},
			body: JSON.stringify({
				from: `Jacob at Pixel Mountain <${OFFICE_EMAIL}>`,
				to: [to],
				reply_to: OFFICE_EMAIL,
				subject: email.subject,
				html: emailHtml(email),
				text: emailText(email),
				headers: unsubscribeHeaders(email),
				...(email.contact && { tags: [{ name: "contact", value: email.contact }] })
			}),
			signal: AbortSignal.timeout(10_000)
		});
		if (response.ok) return null;
		// Only the status: the reply can quote the client's address
		console.error("Resend refused an email:", response.status);
	} catch (problem) {
		console.error("Couldn't reach Resend:", (problem as Error).name);
	}
	return "The email didn't send. Please try again.";
}
