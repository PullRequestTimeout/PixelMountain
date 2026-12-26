import { describe, expect, it } from "vitest";
import {
	daysUntil,
	describeActivity,
	describeDays,
	groupForToday,
	keysOf,
	PACKAGES,
	sortItems,
	startingItems,
	waitingAfter,
	type Item,
	type Stage
} from "../src/lib/projects.ts";
import { suggestedPages, websiteIntake } from "../src/lib/forms/website-intake.ts";
import { BUSINESSES } from "../src/lib/projects.ts";

type Part = Pick<Item, "status" | "waiting_on">;
const project = (name: string, stage: Stage, launch_on: string | null, ...items: Part[]) => ({
	name,
	stage,
	launch_on,
	items
});
const client: Part = { status: "needed", waiting_on: "client" };
const me: Part = { status: "received", waiting_on: "me" };
const done: Part = { status: "done", waiting_on: "me" };
const names = (list: { name: string }[]) => list.map((p) => p.name);

describe("projects", () => {
	it("groups active projects by who they're waiting on, soonest launch first", () => {
		const groups = groupForToday([
			project("both", "building", null, client, me),
			project("client", "intake", "2027-03-01", client, done),
			project("nothing left", "review", "2027-02-01", done),
			project("paused", "paused", "2027-01-01", me),
			project("live", "live", "2026-01-01", me),
			project("managed", "managed", null, client),
			project("managed, all done", "managed", null, done)
		]);
		// Launched sites come last, and only while there's something to do
		expect(names(groups.me)).toEqual(["nothing left", "both", "live"]);
		expect(names(groups.client)).toEqual(["client", "both", "managed"]);
		expect(names(groups.launches)).toEqual(["nothing left", "client"]);
	});

	it("passes an item over when it's asked for or received", () => {
		expect(waitingAfter("asked", "me")).toBe("client");
		expect(waitingAfter("received", "client")).toBe("me");
		expect(waitingAfter("stand_in", "client")).toBe("client");
	});

	it("starts websites with a list that covers every intake question, and others empty", () => {
		const keys = startingItems("pro").map((i) => i.key);
		expect(new Set(keys).size).toBe(keys.length);
		for (const { id } of websiteIntake("trades").questions) expect(keys).toContain(id);
		expect(startingItems("weddings")).toEqual([]);
		expect(startingItems(null)).toEqual([]);
		expect(startingItems("pro", "managed")).toEqual([]);
		expect(keysOf(PACKAGES).filter((p) => startingItems(p).length)).toHaveLength(5);
	});

	it("knows the same types of business as the intake", () => {
		expect(keysOf(BUSINESSES).sort()).toEqual(Object.keys(suggestedPages).sort());
	});

	it("keeps the list in order, with added items last", () => {
		const items = [
			{ key: "added-1", label: "Video" },
			{ key: "logo", label: "Logo" },
			{ key: "added-2", label: "Awards" },
			{ key: "details", label: "Business details" }
		];
		expect(sortItems(items).map((i) => i.label)).toEqual([
			"Business details",
			"Logo",
			"Awards",
			"Video"
		]);
	});

	it("counts days by the date in BC, not in UTC", () => {
		// 8pm on January 4 in BC, already January 5 in UTC
		const evening = new Date("2027-01-05T03:00:00Z");
		expect(daysUntil("2027-01-04", evening)).toBe(0);
		expect(describeDays(daysUntil("2027-01-05", evening))).toBe("Tomorrow");
		expect(describeDays(daysUntil("2027-01-01", evening))).toBe("3 days ago");
	});

	it("describes what happened in plain words", () => {
		expect(describeActivity({ kind: "stage", detail: { to: "review" } })).toBe("Moved to Review");
		expect(
			describeActivity({ kind: "item_status", detail: { label: "Logo", to: "stand_in" } })
		).toBe("Logo: stand-in");
		expect(describeActivity({ kind: "launch_date", detail: { to: "2027-01-04" } })).toBe(
			"Launch date set to January 4, 2027"
		);
	});
});
