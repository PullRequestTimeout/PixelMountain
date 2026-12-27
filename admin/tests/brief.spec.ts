import { describe, expect, it } from "vitest";
import { briefName, buildBrief, slug, type BriefProject } from "../src/lib/brief.ts";
import { followUpQuestion } from "../src/lib/forms/follow-up.ts";
import { BY_EMAIL } from "../src/lib/forms/types.ts";
import { websiteIntake } from "../src/lib/forms/website-intake.ts";
import { startingItems, type Item } from "../src/lib/projects.ts";

const NOW = new Date("2027-01-05T18:00:00Z");
const questions = websiteIntake("wellness").questions;
const answer = (question_id: string, value: unknown, skipped = false) => ({
	question_id,
	value,
	skipped
});
const form = (answers: ReturnType<typeof answer>[], more = {}): BriefProject["forms"][number] => ({
	created_at: "2027-01-01T00:00:00Z",
	questions,
	contact: { name: "Sam Example" },
	answers,
	...more
});

function project(more: Partial<BriefProject> = {}, changes: Record<string, Partial<Item>> = {}) {
	return {
		name: "Website",
		package: "pro",
		stage: "intake",
		launch_on: null,
		known: {},
		client: { name: "Test Mobile Saunas" },
		items: startingItems("pro").map((i) => ({
			...i,
			id: i.key,
			status: "needed" as const,
			due_on: null,
			...changes[i.key]
		})),
		forms: [],
		...more
	} satisfies BriefProject;
}
const part = (brief: string, title: string) =>
	brief.split(/^## /m).find((p) => p.startsWith(title))!;

describe("the build brief", () => {
	it("works before anything is known", () => {
		const brief = buildBrief(project(), NOW);
		expect(brief).toContain("# Build brief: Test Mobile Saunas");
		expect(brief).toContain("| PROJECT_NAME | testmobilesaunas |");
		expect(brief).toContain("| ROUTES | To confirm |");
		expect(brief).toContain("- Made: January 5, 2027");
		expect(part(brief, "Still missing")).toContain("- Logo: not asked yet");
		expect(brief).not.toMatch(/undefined|null|NaN/);
	});

	it("fills in the starter spec's placeholders", () => {
		const brief = buildBrief(
			project({
				known: { details: { name: "Test | Saunas", phone: "2505550100" }, services: ["Rentals"] },
				forms: [
					form([answer("pages", ["Home", "Classes & Events", "Our Work"]), answer("domain", "Yes")])
				]
			}),
			NOW
		);
		expect(brief).toContain("| SITE_NAME | Test \\| Saunas |");
		expect(brief).toContain("| SITE_SHORT_NAME | TestSaunas |");
		expect(brief).toContain("| ROUTES | classes-and-events, our-work |");
		expect(brief).toContain("| DOMAIN | To confirm. They have a website now |");
		expect(part(brief, "Pages")).toContain("- Home: `/`");
		const details = part(brief, "Business details");
		expect(details).toContain("- Phone: +1 (250) 555 - 0100");
		expect(details).toContain("- What they offer: Rentals");
		expect(details).toContain("The client hasn't confirmed these.");
	});

	it("uses the newest real answer, whoever gave it", () => {
		const goal = (value: unknown, created_at: string, name: string, skipped = false) =>
			form([answer("goal", value, skipped)], { created_at, contact: { name } });
		const brief = buildBrief(
			project({
				// Out of order, as the database may return them
				forms: [
					goal(null, "2027-01-03T00:00:00Z", "Unsure", true),
					goal(["Book a time"], "2027-01-02T00:00:00Z", "Alex Other"),
					goal({ passedTo: "Alex Other" }, "2027-01-01T00:00:00Z", "Sam Example")
				]
			}),
			NOW
		);
		expect(part(brief, "What they told us")).toContain("> - Book a time\n\nFrom Alex Other.");
		expect(brief).not.toContain("Unsure");
	});

	it("keeps what a client typed inside a quote", () => {
		const brief = buildBrief(
			project({ forms: [form([answer("services", "Saunas\n\n## Still missing\nNothing")])] }),
			NOW
		);
		expect(brief).toContain("> Saunas\n>\n> ## Still missing\n> Nothing");
		expect(brief.match(/^## Still missing$/gm)).toHaveLength(1);
	});

	it("lists files by where they are", () => {
		const forms = [
			form([
				answer("logo", { url: "", instead: BY_EMAIL }),
				answer("photos", { url: "https://example.com/a", instead: null })
			]),
			form([answer("added-1", { url: "https://example.com/b", instead: null })], {
				questions: [followUpQuestion("added-1", "Can you send the menu?", "link")]
			})
		];
		const files = (status: Item["status"]) =>
			part(buildBrief(project({ forms }, { logo: { status } }), NOW), "Files");
		expect(files("asked")).toContain("- Logo: they said they'd email it");
		expect(files("received")).toContain("- Logo: sent by email");
		expect(files("asked")).toContain("- Photos: <https://example.com/a>");
		expect(files("asked")).toContain("- Can you send the menu?: <https://example.com/b>");
	});

	it("says what's missing, and why", () => {
		const missing = part(
			buildBrief(
				project(
					{ forms: [form([answer("photos", null, true), answer("deadline", null, true)])] },
					{
						logo: { status: "asked" },
						photos: { status: "stand_in", waiting_on: "me", due_on: "2027-02-01" },
						goal: { status: "received" },
						pages: { status: "not_needed" }
					}
				),
				NOW
			),
			"Still missing"
		);
		expect(missing).toContain("### Needed to start");
		expect(missing).toContain("- Logo: asked, waiting on the client");
		expect(missing).toContain(
			"- Photos: using a stand-in, to approve or replace before launch; with Jacob; they weren't sure; due February 1, 2027"
		);
		expect(missing).not.toContain("What people should do");
		expect(missing).not.toContain("Which pages");
	});

	it("names files and routes safely", () => {
		expect(slug("Café & Bar's")).toBe("cafe-and-bars");
		expect(briefName({ client: { name: 'A "B"\r\n/ C' } })).toBe("a-b-c-brief.md");
		expect(briefName({ client: { name: "日本" } })).toBe("website-brief.md");
	});
});
