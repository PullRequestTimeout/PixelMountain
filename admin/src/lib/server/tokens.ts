import { createHash, randomBytes } from "node:crypto";

// Client form links. The token goes in the link; only its hash is stored, so a leaked database
// can't be used to open forms.
export function createToken(): { token: string; hash: string } {
	const token = randomBytes(24).toString("base64url");
	return { token, hash: hashToken(token) };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const isTokenShaped = (value: string) => /^[A-Za-z0-9_-]{32}$/.test(value);

type Link = { status: string; expires_at: string | null };

// "cancelled" is how a link is revoked
export function isLinkOpen(link: Link, now = new Date()): boolean {
	if (!["sent", "started"].includes(link.status)) return false;
	return !!link.expires_at && new Date(link.expires_at) > now;
}
