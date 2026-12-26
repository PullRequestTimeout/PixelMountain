import { escapeHtml } from "$lib/utils/escapeHtml";

interface ContactEmail {
	name: string;
	email: string;
	message: string;
	topic: string;
	package: string;
	// Path of the page the form was sent from
	page: string;
}

// Email clients need absolute URLs, and the logo has to be a PNG (many don't show SVG or WebP)
const SITE = "https://pixelmountain.ca";
const FONT =
	"-apple-system, BlinkMacSystemFont, 'Avenir Next', Avenir, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";

// Builds the email the contact form sends. Laid out with tables and inline styles because Outlook and
// Gmail ignore most other CSS; the <style> block only adds dark mode where it's supported.
// Everything in `values` is raw user input, so it has to be escaped here.
export function contactEmail(values: ContactEmail): { html: string; text: string } {
	const page = values.page.startsWith("/") ? values.page : "/";
	const name = escapeHtml(values.name);
	const email = escapeHtml(values.email);
	const message = escapeHtml(values.message).replace(/\r\n|\r|\n/g, "<br>");
	const preview = escapeHtml([...values.message.replace(/\s+/g, " ")].slice(0, 140).join(""));
	const mailto = `mailto:${encodeURIComponent(values.email).replace("%40", "@")}?subject=${encodeURIComponent("Re: Your message to Pixel Mountain Creative")}`;
	const topic = values.topic || "Not specified";

	const link = (href: string, label: string) =>
		`<a class="link" href="${escapeHtml(href)}" style="color:#005cb2;text-decoration:underline;">${label}</a>`;
	const row = (label: string, value: string) => `
<tr>
<td class="mute line" width="112" valign="top" style="width:112px;padding:12px 16px 12px 0;border-top:1px solid #cdccc6;font-family:${FONT};font-size:14px;line-height:22px;color:#5b5b5b;">${label}</td>
<td class="ink line" valign="top" style="padding:12px 0;border-top:1px solid #cdccc6;font-family:${FONT};font-size:16px;line-height:22px;color:#111111;word-break:break-word;">${value}</td>
</tr>`;

	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>New message from ${name}</title>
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
.line { border-color: #313131 !important; }
.link { color: #5aa9ff !important; }
}
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#f2f1ed;">
<div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
<table class="bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f1ed;">
<tr>
<td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr>
<td class="pad" bgcolor="#111111" style="padding:28px 40px;background-color:#111111;">
<img src="${SITE}/assets/images/email/logo.png" width="200" height="28" alt="Pixel Mountain" style="display:block;border:0;font-family:${FONT};font-size:22px;font-weight:bold;color:#ffffff;">
</td>
</tr>
<tr>
<td class="card pad" style="padding:40px;background-color:#ffffff;">
<h1 class="ink" style="margin:0 0 28px;font-family:${FONT};font-size:26px;line-height:32px;font-weight:500;color:#111111;word-break:break-word;">New message from ${name}</h1>
<p class="ink" style="margin:0 0 32px;font-family:${FONT};font-size:17px;line-height:27px;color:#111111;word-break:break-word;">${message}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 40px;">
<tr>
<td bgcolor="#0070d5" style="background-color:#0070d5;">
<a href="${escapeHtml(mailto)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:500;color:#ffffff;text-decoration:none;word-break:break-word;">Reply to ${name}</a>
</td>
</tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${row("Email", link(mailto, email))}${row("Help with", escapeHtml(topic))}${values.package ? row("Package", escapeHtml(values.package)) : ""}${row("Sent from", link(SITE + page, escapeHtml(page === "/" ? "Home page" : page)))}
</table>
</td>
</tr>
<tr>
<td class="mute pad" style="padding:20px 40px;font-family:${FONT};font-size:13px;line-height:20px;color:#5b5b5b;">Sent by the contact form on pixelmountain.ca</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;

	const text = [
		`New message from ${values.name}`,
		values.message,
		[
			`Email: ${values.email}`,
			`Help with: ${topic}`,
			...(values.package ? [`Package: ${values.package}`] : []),
			`Sent from: ${SITE}${page}`
		].join("\n")
	].join("\n\n");

	return { html, text };
}
