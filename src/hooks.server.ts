import type { Handle } from "@sveltejs/kit";
import css from "./app.css?inline";

// Puts the global stylesheet straight into the page, so it doesn't hold up the first paint
export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace("<!-- app.css -->", () => `<style>${css}</style>`)
	});
