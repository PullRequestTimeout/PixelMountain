import { expect, it, vi } from "vitest";

vi.mock("$app/env", () => ({ dev: true }));
const { isOwnPage } = await import("../src/lib/server/next-page.ts");

it("only goes on to the admin's own pages after sign-in", () => {
	for (const path of ["/account", "/reminders/00000000-0000-4000-8000-000000000001"])
		expect(isOwnPage(path)).toBe(true);
	for (const path of ["//example.com", "/\\example.com", "https://example.com", "", "/a?b", "/a:b"])
		expect(isOwnPage(path), path).toBe(false);
});
