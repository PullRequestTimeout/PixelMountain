import { createHash, createHmac } from "node:crypto";

// Client form links. The token is worked out from the form's id and a secret that isn't in the
// database, so a link can be shown again but a leaked database can't be used to open forms. Only the
// token's hash is stored.
export const createToken = (requestId: string, secret: string) =>
	createHmac("sha256", secret)
		.update(`form:${requestId}`)
		.digest()
		.subarray(0, 24)
		.toString("base64url");

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const isTokenShaped = (value: string) => /^[A-Za-z0-9_-]{32}$/.test(value);

type Link = { status: string; expires_at: string | null };

export const LINK_DAYS = 30;
export const newExpiry = (now = new Date()) =>
	new Date(now.getTime() + LINK_DAYS * 86_400_000).toISOString();

// "cancelled" is how a link is revoked
export function isLinkOpen(link: Link, now = new Date()): boolean {
	if (!["sent", "started"].includes(link.status)) return false;
	return !!link.expires_at && new Date(link.expires_at) > now;
}
