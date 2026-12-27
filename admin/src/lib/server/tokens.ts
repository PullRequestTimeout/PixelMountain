import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const sign = (text: string, secret: string) =>
	createHmac("sha256", secret).update(text).digest().subarray(0, 24).toString("base64url");

// Client form links. The token is worked out from the form's id and a secret that isn't in the
// database, so a link can be shown again but a leaked database can't be used to open forms. Only the
// token's hash is stored.
export const createToken = (requestId: string, secret: string) => sign(`form:${requestId}`, secret);

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const isTokenShaped = (value: string) => /^[A-Za-z0-9_-]{32}$/.test(value);

// Unsubscribe links. They hold the contact's id, because they have to work for as long as the email
// exists, and "stop:" keeps one from ever opening a form
export const createStopToken = (contactId: string, secret: string) =>
	`${contactId}.${sign(`stop:${contactId}`, secret)}`;
// The same for a lead
export const createLeadStopToken = (leadId: string, secret: string) =>
	`${leadId}.${sign(`stop-lead:${leadId}`, secret)}`;

// A monthly report's page
export const createReportToken = (reportId: string, secret: string) =>
	`${reportId}.${sign(`report:${reportId}`, secret)}`;

export const readStopToken = (token: string, secret: string) =>
	readToken(token, secret, createStopToken);
export const readLeadStopToken = (token: string, secret: string) =>
	readToken(token, secret, createLeadStopToken);
export const readReportToken = (token: string, secret: string) =>
	readToken(token, secret, createReportToken);

function readToken(token: string, secret: string, create: typeof createStopToken): string | null {
	const [id] = token.split(".");
	const [given, right] = [token, create(id, secret)].map((t) => Buffer.from(t));
	return /^[0-9a-f-]{36}$/.test(id) &&
		given.length === right.length &&
		timingSafeEqual(given, right)
		? id
		: null;
}

export const unsubscribeLink = (contactId: string, origin: string, secret: string) =>
	`${origin}/unsubscribe/${createStopToken(contactId, secret)}`;

export const leadUnsubscribeLink = (leadId: string, origin: string, secret: string) =>
	`${origin}/unsubscribe/${createLeadStopToken(leadId, secret)}`;

export const reportLink = (reportId: string, origin: string, secret: string) =>
	`${origin}/report/${createReportToken(reportId, secret)}`;

type Link = { status: string; expires_at: string | null };

export const LINK_DAYS = 30;
export const newExpiry = (now = new Date()) =>
	new Date(now.getTime() + LINK_DAYS * 86_400_000).toISOString();

// "cancelled" is how a link is revoked
export function isLinkOpen(link: Link, now = new Date()): boolean {
	if (!["sent", "started"].includes(link.status)) return false;
	return !!link.expires_at && new Date(link.expires_at) > now;
}
