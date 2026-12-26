import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-netlify";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes("node_modules") ? undefined : true
			},
			adapter: adapter({ edge: false, split: false }),
			// SvelteKit adds a nonce or hash for its own inline scripts
			csp: {
				mode: "auto",
				directives: {
					"default-src": ["self"],
					"script-src": ["self"],
					// Svelte transitions and style: attributes need inline styles
					"style-src": ["self", "unsafe-inline"],
					"img-src": ["self", "blob:", "data:"],
					"media-src": ["self", "blob:"],
					"font-src": ["self"],
					"connect-src": ["self", "https://*.supabase.co"],
					"worker-src": ["self"],
					"object-src": ["none"],
					"base-uri": ["none"],
					"form-action": ["self"],
					"frame-ancestors": ["none"]
				}
			}
		})
	]
});
