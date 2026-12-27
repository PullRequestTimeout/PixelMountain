// Checks that a webhook came from Resend, which signs them the way Svix does. Pure
import { createHmac, timingSafeEqual } from "node:crypto";

// Older ones are refused, so a copied request can't be sent again later
const TOLERANCE = 5 * 60;

export function isSigned(body: string, headers: Headers, secret: string, now: Date): boolean {
	const id = headers.get("svix-id");
	const timestamp = headers.get("svix-timestamp") ?? "";
	if (!id || !/^\d+$/.test(timestamp)) return false;
	if (Math.abs(now.getTime() / 1000 - Number(timestamp)) > TOLERANCE) return false;
	const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
	if (!key.length) return false;
	const right = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest();
	// Several while a secret is being replaced
	return (headers.get("svix-signature") ?? "").split(" ").some((entry) => {
		const [version, signature = ""] = entry.split(",");
		const given = Buffer.from(signature, "base64");
		return version === "v1" && given.length === right.length && timingSafeEqual(given, right);
	});
}
