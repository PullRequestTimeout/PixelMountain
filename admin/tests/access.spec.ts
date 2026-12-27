import { describe, expect, it } from "vitest";
import { accessFor, hasRecentCode, redirectFor } from "../src/lib/server/access.ts";

const now = new Date("2026-12-26T20:00:00Z");
const ago = (hours: number) => now.getTime() / 1000 - hours * 3600;
const factor = (status: string) => [{ id: "f", factor_type: "totp", status }];
const claims = (aal: string, hours: number) => ({
	aal,
	amr: [
		{ method: "password", timestamp: ago(0) },
		{ method: "totp", timestamp: ago(hours) }
	]
});

describe("sign-in steps", () => {
	it("needs two-factor to be set up and finished", () => {
		expect(accessFor({ aal: "aal1" }, undefined, now)).toBe("setup");
		expect(accessFor({ aal: "aal1" }, factor("unverified"), now)).toBe("setup");
	});

	it("doesn't accept a password alone", () => {
		expect(accessFor({ aal: "aal1" }, factor("verified"), now)).toBe("code");
		expect(accessFor(claims("aal1", 0), factor("verified"), now)).toBe("code");
	});

	it("asks for a code again after 12 hours", () => {
		expect(accessFor(claims("aal2", 11.9), factor("verified"), now)).toBe("in");
		expect(accessFor(claims("aal2", 12), factor("verified"), now)).toBe("code");
	});

	it("asks again when it can't tell how old the code is", () => {
		expect(accessFor({ aal: "aal2" }, factor("verified"), now)).toBe("code");
		expect(accessFor({ aal: "aal2", amr: ["totp"] }, factor("verified"), now)).toBe("code");
	});

	it("can ask sooner for something sensitive", () => {
		expect(hasRecentCode(claims("aal2", 1), now, 300)).toBe(false);
	});
});

describe("where visitors are sent", () => {
	it("keeps everyone else off every page that isn't listed", () => {
		for (const route of ["/", "/clients/[id]", "/sign-in-other", null]) {
			expect(redirectFor(route, "signed_out")).toBe("/sign-in");
			expect(redirectFor(route, "setup")).toBe("/sign-in/setup");
			expect(redirectFor(route, "code")).toBe("/sign-in/code");
		}
		expect(redirectFor("/clients/[id]", "in")).toBeNull();
	});

	it("lets clients open a form link without signing in, and nothing near it", () => {
		expect(redirectFor("/f/[token]", "signed_out")).toBeNull();
		expect(redirectFor("/f", "signed_out")).toBe("/sign-in");
	});

	it("lets anyone with an email unsubscribe without signing in", () => {
		for (const route of ["/unsubscribe/[token]", "/api/unsubscribe"])
			expect(redirectFor(route, "signed_out")).toBeNull();
	});

	it("keeps reminders, briefs and devices private", () => {
		for (const route of [
			"/(app)/reminders/[id=uuid]",
			"/(app)/projects/[id=uuid]/brief",
			"/(app)/vault",
			"/(app)/account",
			"/api/vault",
			"/api/push",
			"/api/notifications"
		])
			expect(redirectFor(route, "signed_out")).toBe("/sign-in");
	});

	it("lets someone reset their password, which still needs a code", () => {
		for (const route of ["/sign-in/forgot", "/sign-in/reset"]) {
			expect(redirectFor(route, "signed_out")).toBeNull();
			expect(redirectFor(route, "code")).toBeNull();
			expect(redirectFor(route, "in")).toBe("/");
		}
	});

	it("doesn't let a step be skipped or repeated", () => {
		expect(redirectFor("/sign-in/setup", "code")).toBe("/sign-in/code");
		expect(redirectFor("/sign-in/setup", "signed_out")).toBe("/sign-in");
		expect(redirectFor("/sign-in/setup", "in")).toBe("/");
		expect(redirectFor("/sign-in/code", "code")).toBeNull();
	});
});
