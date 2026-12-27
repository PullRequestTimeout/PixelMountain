// What a client's email looks like. Pure, so the admin can show exactly what's sent
import { OFFICE_EMAIL, SIGN_OFF, type OutgoingEmail } from "./messages.ts";

export const SITE = "https://pixelmountain.ca";
// Commercial email has to include one
export const ADDRESS = "PO Box 2242, Rossland, British Columbia V0G 1Y0";
const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";

const escape = (text: string) =>
	text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\r\n|\r|\n/g, "<br>");

const DOING = { doing: "is working on", ongoing: "looks after", done: "worked on" };
const why = ({ website, work = "doing" }: Pick<OutgoingEmail, "website" | "work">) =>
	`You're getting this because Pixel Mountain ${DOING[work]} ${website ? "your website" : "a project for you"}.`;

const isMail = (url: string) => url.startsWith("mailto:");

// Tables and inline styles, because Outlook and Gmail ignore most other CSS. The layout matches the
// public site's contact email, and the logo has to be a PNG at a full address
export function emailHtml(email: OutgoingEmail) {
	const { subject, body, button, url, unsubscribe } = email;
	const link = (href: string, label: string, style = "") =>
		`<a class="link" href="${escape(href)}" style="color:#005cb2;text-decoration:underline;${style}">${escape(label)}</a>`;
	const text = `font-family:${FONT};font-size:17px;line-height:27px;color:#111111;`;
	const small = `font-family:${FONT};font-size:13px;line-height:20px;color:#5b5b5b;`;
	const action = (href: string, label: string) =>
		`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0070d5" style="border-radius:4px;background-color:#0070d5;">
<a href="${escape(href)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:17px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;">${escape(label)}</a>
</td></tr></table>
<p class="mute" style="margin:16px 0 32px;${small}">${
			isMail(href)
				? `Or write to ${link(href, OFFICE_EMAIL)}`
				: `If the button doesn't work, use this link:<br>${link(href, href, "word-break:break-all;")}`
		}</p>
`;
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(subject)}</title>
<style>
:root { color-scheme: light dark; }
@media (max-width: 480px) {
.pad { padding-left: 24px !important; padding-right: 24px !important; }
}
@media (prefers-color-scheme: dark) {
.bg { background-color: #111111 !important; }
.card { background-color: #1c1c1c !important; }
.ink { color: #ffffff !important; }
.mute { color: #9a9a9a !important; }
.link { color: #5aa9ff !important; }
}
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#f2f1ed;">
<div style="display:none;max-height:0;overflow:hidden;">${escape(body)}</div>
<table class="bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f1ed;"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td class="pad" bgcolor="#111111" style="padding:28px 40px;background-color:#111111;">
<img src="${SITE}/assets/images/email/logo.png" width="200" height="28" alt="Pixel Mountain" style="display:block;border:0;font-family:${FONT};font-size:22px;font-weight:bold;color:#ffffff;">
</td></tr>
<tr><td class="card pad" style="padding:40px;background-color:#ffffff;">
<p class="ink" style="margin:0 0 28px;${text}word-break:break-word;">${escape(body)}</p>
${url && button ? action(url, button) : ""}<p class="ink" style="margin:0;${text}">${escape(SIGN_OFF)}</p>
</td></tr>
<tr><td class="mute pad" style="padding:20px 40px;${small}">
${why(email)}<br>
${link(SITE, "pixelmountain.ca")} &nbsp; ${link(unsubscribe, "Unsubscribe")}<br>
${ADDRESS}
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

export const emailText = ({ body, button, url, unsubscribe, ...about }: OutgoingEmail) =>
	[
		body,
		...(url ? [`${button}: ${isMail(url) ? OFFICE_EMAIL : url}`] : []),
		SIGN_OFF,
		`${why(about)}\n${SITE}\nUnsubscribe: ${unsubscribe}\n${ADDRESS}`
	].join("\n\n");

// To look at in the admin, where its links shouldn't open
export const emailPreview = (email: OutgoingEmail) =>
	emailHtml(email).replace(/ href="[^"]*"/g, "");

// Lets mail apps show an unsubscribe button of their own. It turns everything off, and goes to a
// Netlify function because SvelteKit refuses forms posted from other sites
export function unsubscribeHeaders({ unsubscribe }: Pick<OutgoingEmail, "unsubscribe">) {
	const { origin, pathname } = new URL(unsubscribe);
	const token = pathname.split("/").pop();
	return {
		"List-Unsubscribe": `<${origin}/.netlify/functions/unsubscribe?token=${token}>`,
		"List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
	};
}
