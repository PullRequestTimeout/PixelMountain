// When check-ins are suggested, and sending them, on the real migrations and on days chosen here
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { countWords, MAX_MESSAGE_WORDS } from "../src/lib/forms/types.ts";
import type { OutgoingEmail } from "../src/lib/forms/messages.ts";
import { emailHtml, emailText } from "../src/lib/forms/email-html.ts";
import { suggest, type ProjectState } from "../src/lib/server/check-ins.ts";
import {
	finishMessage,
	loadMessage,
	messageCheck,
	type ClientMessage
} from "../src/lib/server/messages.ts";
import type { Notice } from "../src/lib/server/push.ts";
import { describeReport } from "../src/lib/sites.ts";
import { fill, TEMPLATES, unfinished, unknownBlank } from "../src/lib/templates.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const day = (text: string) => new Date(`${text}T19:00:00Z`);

describe("what's suggested", () => {
	const START = day("2027-01-04");
	const project = (changes: Partial<ProjectState> = {}): ProjectState => ({
		id: "p",
		stage: "building",
		package: "pro",
		createdAt: START,
		finishedAt: null,
		launchOn: null,
		touches: [],
		lastAutoMessageAt: null,
		pausedUntil: null,
		past: [],
		...changes
	});
	const kind = (changes: Partial<ProjectState>, on: string) =>
		suggest(project(changes), day(on))?.kind ?? null;

	it("checks in 2 weeks after they were last in touch, either way", () => {
		expect(kind({}, "2027-01-17")).toBeNull();
		expect(kind({}, "2027-01-18")).toBe("check_in");
		expect(kind({ stage: "review" }, "2027-01-18")).toBe("check_in");
		expect(kind({ touches: [null, day("2027-01-10")] }, "2027-01-18")).toBeNull();
		expect(kind({ touches: [null, day("2027-01-10")] }, "2027-01-24")).toBe("check_in");
		// Skipping one counts too
		expect(kind({ past: [{ kind: "check_in", at: day("2027-01-18") }] }, "2027-01-31")).toBeNull();
	});

	it("leaves out other stages, shoots and paused clients", () => {
		for (const stage of ["intake", "launching", "paused", "closed", "live", "managed"] as const)
			expect(kind({ stage }, "2027-03-01")).toBeNull();
		expect(kind({ package: "weddings" }, "2027-03-01")).toBeNull();
		expect(kind({ pausedUntil: day("2027-03-02") }, "2027-03-01")).toBeNull();
	});

	it("asks how a launch went, then for a testimonial, once each", () => {
		const live = { stage: "live", finishedAt: START } as const;
		expect(kind(live, "2027-01-17")).toBeNull();
		expect(kind(live, "2027-01-18")).toBe("launched");
		const asked = { ...live, past: [{ kind: "launched", at: day("2027-01-18") }] };
		expect(kind(asked, "2027-02-17")).toBeNull();
		expect(kind(asked, "2027-02-18")).toBe("testimonial");
		const both = [...asked.past, { kind: "testimonial", at: day("2027-02-18") }];
		expect(kind({ ...live, past: both }, "2027-03-18")).toBeNull();
		// Monthly reports cover the first for managed sites
		expect(kind({ ...live, stage: "managed" }, "2027-01-20")).toBeNull();
		expect(kind({ ...live, stage: "managed" }, "2027-02-18")).toBe("testimonial");
	});

	it("never brings up projects that finished long ago, or that have no date", () => {
		expect(kind({ stage: "live", launchOn: "2025-06-01" }, "2027-01-18")).toBeNull();
		expect(kind({ stage: "live" }, "2027-01-18")).toBeNull();
		expect(kind({ stage: "live", launchOn: "2027-01-04" }, "2027-01-18")).toBe("launched");
		expect(kind({ stage: "live", launchOn: "2027-06-01" }, "2027-01-18")).toBeNull();
	});

	it("offers another shoot 11 months later, and nothing after a year", () => {
		const shoot = { package: "weddings", stage: "closed", finishedAt: START } as const;
		const past = [{ kind: "testimonial", at: day("2027-02-20") }];
		expect(kind({ ...shoot, past }, "2027-12-04")).toBeNull();
		expect(kind({ ...shoot, past }, "2027-12-05")).toBe("rebook");
		expect(kind({ ...shoot, past }, "2028-02-04")).toBeNull();
		expect(kind({ ...shoot, package: "pro", past }, "2027-12-05")).toBeNull();
	});

	it("keeps 3 days between automatic emails", () => {
		const live = { stage: "live", finishedAt: START } as const;
		expect(kind({ ...live, lastAutoMessageAt: day("2027-01-17") }, "2027-01-19")).toBeNull();
		expect(kind({ ...live, lastAutoMessageAt: day("2027-01-17") }, "2027-01-20")).toBe("launched");
	});
});

describe("templates", () => {
	const facts = {
		name: "Sam Smith",
		business: "The Test Bakery",
		package: "pro",
		referrer: "Al Li",
		month: "December",
		// The longest a report gets
		results: describeReport({
			domain: "example.com",
			uptime: 99.98,
			checks: 2976,
			outages: { count: 1, ms: 60_000 },
			speed: 100,
			secure_on: "2026-12-10"
		})
	};

	it("fill in every blank they use", () => {
		for (const template of Object.values(TEMPLATES)) {
			expect(unknownBlank(template)).toBeNull();
			expect(fill(template, facts).body + fill(template, facts).subject).not.toMatch(/[{}]/);
		}
		expect(unknownBlank({ subject: "Hi {frist}", body: "" })).toBe("{frist}");
		expect(fill(TEMPLATES.launched, facts).body).toContain("the Test Bakery website has been live");
		expect(fill(TEMPLATES.testimonial, { ...facts, package: "weddings" }).subject).toBe(
			"Would you write a few words about your photos?"
		);
	});

	it("keep client emails short, and make Jacob write the personal part of outreach", () => {
		for (const [key, template] of Object.entries(TEMPLATES)) {
			const words = fill(template, facts);
			if (key.startsWith("outreach")) expect(countWords(words.body)).toBeLessThanOrEqual(70);
			else {
				expect(countWords(words.body)).toBeLessThanOrEqual(MAX_MESSAGE_WORDS);
				expect(unfinished(words)).toBeNull();
			}
			expect(JSON.stringify(template)).not.toMatch(/quick question|—/i);
		}
		expect(unfinished(fill(TEMPLATES.outreach_published, facts))).toMatch(/^\[say what/);
	});
});

const CLIENT = "00000000-0000-4000-8000-000000000001";
const PROJECT = "00000000-0000-4000-8000-000000000002";
const MONDAY = day("2027-01-18");
let db: PGlite;
let sent: { to: string; email: OutgoingEmail; key: string }[];
let told: Notice[];
let refuse: string | null;
const database = clientFor(() => db);
const sending = {
	origin: "https://example.com",
	secret: "secret",
	send: async (to: string, email: OutgoingEmail, key: string) => {
		if (!refuse) sent.push({ to, email, key });
		return refuse;
	}
};
const check = (now: Date) =>
	messageCheck(database, now, { ...sending, notify: async (notice) => told.push(notice) });
const all = async () =>
	(await db.query<ClientMessage>("select * from messages order by created_at")).rows;

describe("the hourly check", () => {
	beforeEach(async () => {
		db = await createDatabase();
		[sent, told, refuse] = [[], [], null];
		await db.query("insert into clients (id, name) values ($1, 'Test Bakery')", [CLIENT]);
		await db.query(
			`insert into projects (id, client_id, name, package, stage, created_at)
			 values ($1, $2, 'Site', 'pro', 'building', '2027-01-04T19:00:00Z')`,
			[PROJECT, CLIENT]
		);
		await db.query(
			"insert into contacts (client_id, name, email, is_main) values ($1, 'Sam Smith', 'sam@example.com', true)",
			[CLIENT]
		);
	});
	const approve = () => db.query("update messages set status = 'approved'");

	it("suggests one once, and sends nothing until he says yes", async () => {
		expect(await check(day("2027-01-16"))).toEqual({ suggested: 0, sent: 0, failed: 0 }); // Saturday
		expect(await check(MONDAY)).toEqual({ suggested: 1, sent: 0, failed: 0 });
		expect(await check(day("2027-01-20"))).toEqual({ suggested: 0, sent: 0, failed: 0 });
		const [message] = await all();
		expect(told).toMatchObject([
			{ title: "Check in with Test Bakery?", url: `/messages/${message.id}` }
		]);
		expect(message.body).toContain("There's nothing you need to do");
		expect(sent).toEqual([]);
	});

	it("words it differently while something is still to come from them", async () => {
		await db.query(
			"insert into project_items (project_id, key, label) values ($1, 'logo', 'Secret name')",
			[PROJECT]
		);
		await check(MONDAY);
		const [message] = await all();
		expect(message.body).toContain("I need a few things from you");
		expect(JSON.stringify(message)).not.toContain("Secret name");
	});

	it("uses his own words where he's changed them", async () => {
		await db.query(
			"insert into email_templates (key, subject, body) values ('check_in', 'News', 'Hello {first}!')"
		);
		await check(MONDAY);
		expect((await all())[0]).toMatchObject({ subject: "News", body: "Hello Sam!" });
	});

	it("takes it back if they get in touch first, even once it's approved", async () => {
		await check(MONDAY);
		await approve();
		await db.query("update clients set last_heard_at = '2027-01-18T20:00:00Z'");
		expect(await check(day("2027-01-19"))).toEqual({ suggested: 0, sent: 0, failed: 0 });
		expect(await all()).toEqual([]);
		expect((await db.query("select * from notifications")).rows).toEqual([]);
		expect(await check(day("2027-02-02"))).toMatchObject({ suggested: 1 });
	});

	it("sends an approved one once, then waits 2 weeks", async () => {
		await check(MONDAY);
		await approve();
		expect(await check(day("2027-01-19"))).toEqual({ suggested: 0, sent: 1, failed: 0 });
		expect(await check(day("2027-01-20"))).toEqual({ suggested: 0, sent: 0, failed: 0 });
		expect(sent).toHaveLength(1);
		expect(sent[0]).toMatchObject({ to: "sam@example.com", email: { website: true } });
		const { rows } = await db.query("select kind, detail from activity");
		expect(rows).toEqual([
			{ kind: "message_sent", detail: { name: "Sam Smith", what: "check_in" } }
		]);
		expect(await check(day("2027-02-01"))).toMatchObject({ suggested: 0 });
		expect(await check(day("2027-02-02"))).toMatchObject({ suggested: 1 });
	});

	it("keeps an approved one if it doesn't send", async () => {
		await check(MONDAY);
		await approve();
		refuse = "It didn't send.";
		expect(await check(day("2027-01-19"))).toEqual({ suggested: 0, sent: 0, failed: 1 });
		expect(await all()).toMatchObject([{ status: "approved", done_at: null }]);
		refuse = null;
		expect(await check(day("2027-01-19"))).toMatchObject({ sent: 1 });
	});

	it("can't be sent twice at once, and is refused with something left to fill in", async () => {
		await check(MONDAY);
		const loaded = await loadMessage(database, (await all())[0].id);
		if (!loaded || "problem" in loaded) throw new Error("Not loaded");
		const gap = { ...loaded, body: "Hi [name]" };
		expect(await finishMessage(database, gap, MONDAY, sending)).toBe("Fill in [name] first.");
		const both = [1, 2].map(() => finishMessage(database, loaded, MONDAY, sending));
		expect((await Promise.all(both)).filter((r) => r === null)).toHaveLength(1);
		expect(sent).toHaveLength(1);
	});

	it("suggests one at a time to a client with several projects", async () => {
		await db.query(
			`insert into projects (client_id, name, package, stage, created_at)
			 values ($1, 'Shop', 'ecommerce', 'building', '2027-01-04T19:00:00Z')`,
			[CLIENT]
		);
		expect(await check(MONDAY)).toMatchObject({ suggested: 1 });
		expect(await check(day("2027-01-19"))).toMatchObject({ suggested: 0 });
		expect(await all()).toHaveLength(1);
	});

	it("leaves alone anyone who's turned updates off, or can't be reached", async () => {
		await db.query("update contacts set unsubscribed = '{updates}'");
		expect(await check(MONDAY)).toMatchObject({ suggested: 0 });
		await db.query("update contacts set unsubscribed = '{}', email = null");
		expect(await check(MONDAY)).toMatchObject({ suggested: 0 });
		// Still worth a text
		await db.query("update contacts set phone = '+1 (250) 555 - 0100'");
		expect(await check(MONDAY)).toMatchObject({ suggested: 1 });
	});

	it("has no button or empty link in the email", async () => {
		await check(MONDAY);
		await approve();
		await check(MONDAY);
		const [{ email }] = sent;
		expect(emailHtml(email)).not.toMatch(/undefined|href=""|background-color:#0070d5/);
		expect(emailText(email)).toContain("Pixel Mountain is working on your website");
		expect(emailText(email)).not.toContain("undefined");
		expect(emailText({ ...email, work: "done" })).toContain("worked on your website");
	});
});

it("fills in when finished projects were finished, from the log", async () => {
	const fresh = await createDatabase({ until: "0008" });
	await fresh.exec(`
		insert into clients (id, name) values ('${CLIENT}', 'Test');
		insert into projects (id, client_id, name, stage) values ('${PROJECT}', '${CLIENT}', 'Site', 'managed');
		insert into activity (client_id, project_id, kind, detail, created_at) values
			('${CLIENT}', '${PROJECT}', 'stage', '{"from":"launching","to":"live"}', '2026-12-01T00:00:00Z'),
			('${CLIENT}', '${PROJECT}', 'stage', '{"from":"live","to":"managed"}', '2026-12-20T00:00:00Z');`);
	await fresh.migrate("0009");
	const { rows } = await fresh.query<{ finished_at: Date }>("select finished_at from projects");
	expect(rows[0].finished_at).toEqual(new Date("2026-12-01T00:00:00Z"));
});
