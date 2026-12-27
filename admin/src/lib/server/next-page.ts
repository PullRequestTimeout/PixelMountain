// Remembers which page to open once sign-in is finished
import type { Cookies } from "@sveltejs/kit";
import { dev } from "$app/env";

const COOKIE = "pm-next";

// Only ever given the address of one of the admin's own pages
export const rememberPage = (cookies: Cookies, path: string) =>
	cookies.set(COOKIE, path, {
		path: "/",
		httpOnly: true,
		secure: !dev,
		sameSite: "lax",
		maxAge: 15 * 60
	});

// Checked again, because a cookie can be changed: "//example.com" would lead to another site
export function takePage(cookies: Cookies): string {
	const path = cookies.get(COOKIE) ?? "/";
	cookies.delete(COOKIE, { path: "/" });
	return isOwnPage(path) ? path : "/";
}

export const isOwnPage = (path: string) => /^\/(?![/\\])[\w\-/]*$/.test(path);
