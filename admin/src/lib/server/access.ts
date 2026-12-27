// Decides how far through sign-in a visitor is. Pure, so every rule can be tested; the hook enforces it.

// A code is asked for again after this long, even on a device that's still signed in
export const SESSION_SECONDS = 12 * 60 * 60;

// Asked for again before anything sensitive
export const CONFIRM_SECONDS = 10 * 60;

export type Access = "signed_out" | "setup" | "code" | "in";

type Claims = { aal?: string; amr?: ({ method: string; timestamp: number } | string)[] };
type Factor = { id: string; factor_type: string; status: string };

export const verifiedFactor = (factors: Factor[] = []) =>
	factors.find((f) => f.factor_type === "totp" && f.status === "verified");

// Pass a shorter time to ask for two-factor again before something sensitive
export function hasRecentCode(claims: Claims, now: Date, seconds = SESSION_SECONDS): boolean {
	if (claims.aal !== "aal2") return false;
	const times = (claims.amr ?? []).map((entry) =>
		typeof entry !== "string" && entry.method === "totp" ? entry.timestamp : 0
	);
	return now.getTime() / 1000 - Math.max(0, ...times) < seconds;
}

export function accessFor(claims: Claims, factors: Factor[] | undefined, now: Date): Access {
	if (!verifiedFactor(factors)) return "setup";
	return hasRecentCode(claims, now) ? "in" : "code";
}

const STEPS: Record<Access, string> = {
	signed_out: "/sign-in",
	setup: "/sign-in/setup",
	code: "/sign-in/code",
	in: "/"
};

// Form, report and unsubscribe links check their own token, the scheduled checks and the public site's
// contact form their own secrets, and the webhook a signature
const PUBLIC = [
	"/sign-out",
	"/preview/form",
	"/f/[token]",
	"/report/[token]",
	"/unsubscribe/[token]",
	"/api/unsubscribe",
	"/api/jobs",
	"/api/leads",
	"/api/webhooks/resend"
];

// For someone who can't get as far as a code
const FORGOTTEN = ["/sign-in/forgot", "/sign-in/reset"];

// Where to send them instead, or null if they can stay. Everything is private unless it's listed
// here, so a new page is protected without having to remember to do it
export function redirectFor(route: string | null, access: Access): string | null {
	if (PUBLIC.includes(route ?? "")) return null;
	if (access !== "in" && FORGOTTEN.includes(route ?? "")) return null;
	const step = STEPS[access];
	if (access === "in") return route?.startsWith("/sign-in") ? step : null;
	return route === step ? null : step;
}
