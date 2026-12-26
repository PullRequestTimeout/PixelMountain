import { describe, expect, it } from "vitest";
import {
	daysUntil,
	describeActivity,
	describeDays,
	describeDue,
	dueSoon,
	groupForToday,
	keysOf,
	PACKAGES,
	sortItems,
	startingItems,
	tasksFor,
	waitingAfter,
	type Item,
	type Stage
} from "../src/lib/projects.ts";
import { suggestedPages, websiteIntake } from "../src/lib/forms/website-intake.ts";
import { BUSINESSES } from "../src/lib/projects.ts";

type Part = Pick<Item, "status" | "waiting_on" | "due_on">;
const project = (name: string, stage: Stage, launch_on: string | null, ...items: Part[]) => ({
	name,
	stage,
	launch_on,
	items
});
const client: Part = { status: "needed", waiting_on: "client", due_on: null };
const me: Part = { status: "received", waiting_on: "me", due_on: null };
const done: Part = { status: "done", waiting_on: "me", due_on: null };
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

	it("puts the project with the soonest date first, for the side it's waiting on", () => {
		const groups = groupForToday([
			project("launching", "launching", "2027-01-20", client, me),
			project("no dates", "building", null, client, me),
			project("site update", "managed", null, client, { ...me, due_on: "2027-01-10" }),
			project("old date", "building", null, me, { ...done, due_on: "2027-01-01" })
		]);
		expect(names(groups.me)).toEqual(["site update", "launching", "no dates", "old date"]);
		expect(names(groups.client)).toEqual(["launching", "no dates", "site update"]);
	});

	it("lists what's late or due within a week, across projects", () => {
		const now = new Date("2027-01-04T20:00:00Z");
		const on = (due_on: string, part = me) => ({ ...part, due_on });
		const found = dueSoon(
			[
				project("a", "building", null, on("2027-01-11"), on("2027-01-12"), me),
				project("b", "managed", null, on("2027-01-02", client), on("2027-01-04", done))
			],
			now
		);
		expect(found.map((f) => [f.project.name, f.item.due_on])).toEqual([
			["b", "2027-01-02"],
			["a", "2027-01-11"]
		]);
		expect(
			["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-11", "2027-01-12"].map(
				(day) => describeDue(day, now)
			)
		).toEqual([
			"Overdue by 2 days",
			"Overdue by 1 day",
			"Due today",
			"Due tomorrow",
			"Due in 7 days",
			"Due January 12, 2027"
		]);
	});

	it("orders tasks by date, then priority", () => {
		const task = (priority: Item["priority"], due_on: string | null) => ({
			...me,
			priority,
			due_on
		});
		const tasks = [
			task("nice", null),
			task("start", null),
			task("nice", "2027-01-05"),
			{ ...task("start", "2027-01-01"), waiting_on: "client" as const }
		];
		expect(tasksFor(tasks, "me").map((t) => [t.priority, t.due_on])).toEqual([
			["nice", "2027-01-05"],
			["start", null],
			["nice", null]
		]);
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
