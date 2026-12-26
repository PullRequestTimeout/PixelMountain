import { defineConfig } from "vitest/config";

// Plain TypeScript modules and the database rules, so no SvelteKit plugins are needed
export default defineConfig({
	test: {
		environment: "node",
		include: ["src/**/*.spec.ts", "tests/**/*.spec.ts"],
		expect: { requireAssertions: true },
		testTimeout: 30_000
	}
});
