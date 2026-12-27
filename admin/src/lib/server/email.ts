// The emails clients get: one request, one button. Sent with Resend.
import { dev } from "$app/env";
import { RESEND_API_KEY, RESEND_API_URL } from "$app/env/private";
import { OFFICE_EMAIL, SIGN_OFF, type ClientEmail } from "#lib/forms/messages.ts";

// The local app shares the live database, so a real client could be emailed by mistake
export const emailProblem = !RESEND_API_KEY
	? "Email isn't set up yet. Add RESEND_API_KEY."
	: dev && !RESEND_API_URL
		? "Emails only go out from the live admin, not this computer."
		: null;

const escape = (text: string) =>
	text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\r\n|\r|\n/g, "<br>");

const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";

// Tables and inline styles, because Outlook and Gmail ignore most other CSS
export const emailHtml = ({ subject, body, button, url }: ClientEmail) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escape(subject)}</title>
<style>
:root { color-scheme: light dark; }
@media (prefers-color-scheme: dark) {
.bg { background-color: #111111 !important; }
.ink { color: #ffffff !important; }
}
</style>
</head>
<body class="bg" style="margin:0;background-color:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" style="background-color:#ffffff;"><tr><td style="padding:24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td class="ink" style="font-family:${FONT};font-size:17px;line-height:26px;color:#111111;">${escape(body)}</td></tr>
<tr><td style="padding:24px 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0070d5" style="border-radius:4px;background-color:#0070d5;">
<a href="${escape(url)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:17px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;">${escape(button)}</a>
</td></tr></table>
</td></tr>
<tr><td class="ink" style="font-family:${FONT};font-size:17px;line-height:26px;color:#111111;">${escape(SIGN_OFF)}</td></tr>
</table>
</td></tr></table>
</body>
</html>`;

export const emailText = ({ body, button, url }: ClientEmail) =>
	`${body}\n\n${button}: ${url}\n\n${SIGN_OFF}`;

// Returns what to show if it wasn't sent, or null. The key stops a second try sending it twice
export async function sendEmail(
	to: string,
	email: ClientEmail,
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
				text: emailText(email)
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
