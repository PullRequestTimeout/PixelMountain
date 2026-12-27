import { redirect } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";
import { redirectFor } from "#lib/server/access.ts";
import { loadAccess } from "#lib/server/auth.ts";
import { isOwnPage, rememberPage } from "#lib/server/next-page.ts";

// The Content Security Policy is set in vite.config.ts, because SvelteKit adds its nonces there
const headers = {
	"Strict-Transport-Security": "max-age=31536000",
	"X-Content-Type-Options": "nosniff",
	"X-Frame-Options": "DENY",
	"X-Robots-Tag": "noindex, nofollow",
	// Client form links carry a secret in the address, so other sites must never see it. Not "no-referrer":
	// that blanks the origin on plain form posts, which SvelteKit then rejects as forged
	"Referrer-Policy": "same-origin",
	"Cross-Origin-Opener-Policy": "same-origin",
	"Permissions-Policy": "camera=(), geolocation=(), payment=(), microphone=()",
	// Pages hold client details, so nothing should be cached
	"Cache-Control": "private, no-store"
};

export const handle: Handle = async ({ event, resolve }) => {
	await loadAccess(event);
	const elsewhere = redirectFor(event.route.id, event.locals.access);
	if (elsewhere) {
		// Such as a reminder opened from a notification
		if (event.route.id?.startsWith("/(app)/") && isOwnPage(event.url.pathname))
			rememberPage(event.cookies, event.url.pathname);
		redirect(303, elsewhere);
	}

	const response = await resolve(event);
	for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
	return response;
};
