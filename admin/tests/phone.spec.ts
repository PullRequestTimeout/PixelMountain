import { describe, expect, it } from "vitest";
import { dialable, formatPhone } from "../src/lib/phone.ts";

describe("phone numbers", () => {
	it.each([
		"2505550100",
		"250-555-0100",
		"(250) 555-0100",
		"250.555.0100",
		"1 250 555 0100",
		" +12505550100 ",
		"+1 (250) 555 - 0100"
	])("formats %s", (typed) => {
		expect(formatPhone(typed)).toBe("+1 (250) 555 - 0100");
	});

	it("keeps an extension, but doesn't dial it", () => {
		for (const typed of ["250 555 0100 x12", "250-555-0100, ext. 12", "2505550100 extension 12"])
			expect(formatPhone(typed)).toBe("+1 (250) 555 - 0100 ext. 12");
		expect(formatPhone("+1 (250) 555 - 0100 ext. 12")).toBe("+1 (250) 555 - 0100 ext. 12");
		expect(dialable("+1 (250) 555 - 0100 ext. 12")).toBe("+12505550100");
	});

	it("leaves anything else as it was typed", () => {
		for (const typed of [
			"",
			"+44 20 7946 0958",
			"555-0100",
			"+2505550100",
			"ask for Sam",
			"1505550100"
		])
			expect(formatPhone(typed)).toBe(typed);
		expect(dialable("+44 20 7946 0958")).toBe("+442079460958");
	});
});
