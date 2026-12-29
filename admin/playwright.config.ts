import { defineConfig, devices } from "@playwright/test";
import * as webpush from "web-push";

const ALONE = ["limit.e2e.ts", "notifications.e2e.ts", "vault.e2e.ts"];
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
				// Empty, so the tests can't open the real mailbox through admin/.env
				MAIL_USER: "",
				MAIL_PASSWORD: "",
				LEAD_SECRET: "test-lead",
				SITES_API_URL: "http://localhost:5199",
				JOB_SECRET: "test-job",
				RESEND_WEBHOOK_SECRET: `whsec_${btoa("test-webhook-secret")}`,
				COLLECT_LOGINS: "on",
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
		{ name: "phone", testIgnore: ALONE, use: { ...devices["Pixel 7"] } },
		{
			name: "desktop",
			testIgnore: ALONE,
			use: { viewport: { width: 1280, height: 800 } }
		},
		// The list is shared by every test's clients, so it's checked once nothing else is adding to it
		{
			name: "notifications",
			testMatch: "notifications.e2e.ts",
			dependencies: ["phone", "desktop"]
		},
		// There's one vault, so its tests can't run beside each other
		{ name: "vault", testMatch: "vault.e2e.ts", dependencies: ["notifications"] },
		// Uses up the sign-in tries, so it has to be last
		{ name: "limit", testMatch: "limit.e2e.ts", dependencies: ["vault"] }
	]
});
