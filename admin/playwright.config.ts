import { defineConfig, devices } from "@playwright/test";

// Runs against the dev server, because the preview pages don't exist in a production build. It has its
// own port and a fake Supabase, so the tests can't reach the real project through admin/.env
export default defineConfig({
	testDir: "e2e",
	testMatch: "**/*.e2e.ts",
	outputDir: ".playwright",
	webServer: [
		{ command: "node --experimental-strip-types e2e/fake-supabase.ts", port: 5199 },
		{
			command: "npx vite dev --port 5181 --strictPort",
			port: 5181,
			env: { SUPABASE_URL: "http://localhost:5199", SUPABASE_PUBLISHABLE_KEY: "test" }
		}
	],
	use: {
		baseURL: "http://localhost:5181",
		launchOptions: {
			args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
		}
	},
	projects: [
		{ name: "phone", use: { ...devices["Pixel 7"] } },
		{ name: "desktop", use: { viewport: { width: 1280, height: 800 } } }
	]
});
