import { defineConfig, devices } from "@playwright/test";

// Runs against the dev server, because the preview pages don't exist in a production build
export default defineConfig({
	testDir: "e2e",
	testMatch: "**/*.e2e.ts",
	outputDir: ".playwright",
	webServer: { command: "npm run dev", port: 5180, reuseExistingServer: true },
	use: {
		baseURL: "http://localhost:5180",
		launchOptions: {
			args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
		}
	},
	projects: [
		{ name: "phone", use: { ...devices["Pixel 7"] } },
		{ name: "desktop", use: { viewport: { width: 1280, height: 800 } } }
	]
});
