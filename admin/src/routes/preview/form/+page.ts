import { error } from "@sveltejs/kit";
import { dev } from "$app/env";

// For trying the client form while working on it. Doesn't exist on the live site
export function load() {
	if (!dev) error(404);
}
