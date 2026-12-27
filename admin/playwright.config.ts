import { defineConfig, devices } from "@playwright/test";
import * as webpush from "web-push";

const vapid = webpush.generateVAPIDKeys();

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
			env: {
				SUPABASE_URL: "http://localhost:5199",
				SUPABASE_PUBLISHABLE_KEY: "test",
				SUPABASE_SECRET_KEY: "test-secret",
				FORM_LINK_SECRET: "only-for-the-browser-tests-0123456789",
				RESEND_API_KEY: "test",
				RESEND_API_URL: "http://localhost:5199",
				JOB_SECRET: "test-job",
				// Made for these tests and used nowhere else
				VAPID_PUBLIC_KEY: vapid.publicKey,
				VAPID_PRIVATE_KEY: vapid.privateKey
			}
		}
	],
	use: {
		baseURL: "http://localhost:5181"
	},
	projects: [
		{ name: "phone", testIgnore: "limit.e2e.ts", use: { ...devices["Pixel 7"] } },
		{
			name: "desktop",
			testIgnore: "limit.e2e.ts",
			use: { viewport: { width: 1280, height: 800 } }
		},
		// Uses up the sign-in tries, so it has to be last
		{ name: "limit", testMatch: "limit.e2e.ts", dependencies: ["phone", "desktop"] }
	]
});
