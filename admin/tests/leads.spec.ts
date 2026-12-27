// Leads: when an email is allowed, sending it, unsubscribing, and the public site's contact form
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { basisEnds, outreachProblem, type Lead } from "../src/lib/leads.ts";
import type { Letter } from "../src/lib/server/mailbox.ts";
import { addEnquiry, Enquiry, followUps } from "../src/lib/server/leads.ts";
import { isBlocked, loadLead, sendOutreach } from "../src/lib/server/outreach.ts";
import type { Notice } from "../src/lib/server/push.ts";
import {
	createLeadStopToken,
	createStopToken,
	readLeadStopToken,
	readStopToken
} from "../src/lib/server/tokens.ts";
import { isLeadOff, stopLead } from "../src/lib/server/unsubscribe.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const LEAD = "00000000-0000-4000-8000-000000000001";
const CLIENT = "00000000-0000-4000-8000-000000000002";
const NOW = new Date("2027-01-04T19:00:00Z");
const SECRET = "secret";

describe("when an email is allowed", () => {
	const lead = (changes: Partial<Lead> = {}) => ({
		email: "lee@example.org",
		stage: "new" as const,
		basis: "published" as const,
		basis_on: "2027-01-01",
		found: "example.org/contact",
		referrer: "",
		last_reply_at: null,
		...changes
	});
	const problem = (changes: Partial<Lead>, sent = 0, blocked = false, now = NOW) =>
		outreachProblem(lead(changes), { sent, blocked }, now);

	it("needs an address, a reason and something to show for it", () => {
		expect(problem({})).toBeNull();
		expect(problem({ email: null })).toMatch(/email address/);
		expect(problem({ found: " " })).toMatch(/where their address came from/);
		expect(problem({ basis: "referral" })).toMatch(/who referred you/);
		expect(problem({}, 0, true)).toMatch(/unsubscribed/);
		expect(problem({ stage: "lost" })).toMatch(/not going ahead/);
	});

	it("allows one email after a referral", () => {
		const referral = { basis: "referral", referrer: "Al Li" } as const;
		expect(problem(referral)).toBeNull();
		expect(problem(referral, 1)).toMatch(/one email/);
		expect(problem({}, 1)).toBeNull();
	});

	it("runs out 6 months after an enquiry and 2 years after a sale", () => {
		expect(basisEnds({ basis: "asked", basis_on: "2026-08-31" })).toBe("2027-02-28");
		expect(basisEnds({ basis: "client", basis_on: "2024-02-29" })).toBe("2026-02-28");
		expect(basisEnds({ basis: "published", basis_on: "2020-01-01" })).toBeNull();
		expect(problem({ basis: "asked", basis_on: "2026-07-04" })).toBeNull();
		expect(problem({ basis: "asked", basis_on: "2026-07-03" })).toMatch(/6 months/);
		expect(problem({ basis: "client", basis_on: "2025-01-04" })).toBeNull();
		expect(problem({ basis: "client", basis_on: "2025-01-03" })).toMatch(/2 years/);
	});
});

let db: PGlite;
let letters: Letter[];
let told: Notice[];
let broken: Error | null;
const database = clientFor(() => db);
const push = async (notice: Notice) => told.push(notice);
const words = { subject: "Hello", body: "Hi Lee, a personal note." };
const load = async () => {
	const loaded = await loadLead(database, LEAD);
	if (!loaded || "problem" in loaded) throw new Error("Not loaded");
	return loaded;
};
const send = async (given = words, now = NOW) =>
	sendOutreach(database, await load(), given, now, {
		origin: "https://example.com",
		secret: SECRET,
		send: async (letter) => {
			if (broken) throw broken;
			return `<${letters.push(letter)}@x>`;
		}
	});

beforeEach(async () => {
	db = await createDatabase();
	[letters, told, broken] = [[], [], null];
	await db.query(
		`insert into leads (id, name, business, email, basis, basis_on, found)
		 values ($1, 'Lee', 'Lee''s Cafe', 'Lee@Example.org', 'published', '2027-01-01', 'their site')`,
		[LEAD]
	);
});

describe("outreach", () => {
	it("goes out with his details and an unsubscribe link, and sets a day to follow up", async () => {
		expect(await send()).toBeNull();
		const [letter] = letters;
		expect(letter.to).toBe("Lee@Example.org");
		expect(letter.text).toMatch(/^Hi Lee, a personal note\.\n\nJacob\nPixel Mountain Creative\n/);
		expect(letter.text).toContain("PO Box");
		expect(letter.text).toContain(
			`https://example.com/unsubscribe/${createLeadStopToken(LEAD, SECRET)}`
		);
		expect(letter.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
		const { lead, sent } = await load();
		expect(lead).toMatchObject({ stage: "contacted", follow_up_on: "2027-01-11" });
		expect(sent).toMatchObject([{ ...words, mail_id: "<1@x>" }]);
		// The next one is in the same conversation
		await send();
		expect(letters[1].after).toBe("<1@x>");
	});

	it("isn't sent with a blank left in it, or without naming who referred them", async () => {
		expect(await send({ ...words, body: "Hi [name]" })).toBe("Fill in [name] first.");
		await db.exec("update leads set basis = 'referral', referrer = 'Al Li'");
		expect(await send()).toMatch(/has to say that Al Li/);
		expect(await send({ ...words, body: "Al Li referred me to you." })).toBeNull();
		expect(letters).toHaveLength(1);
	});

	it("leaves nothing behind if it doesn't send, and can't be sent twice at once", async () => {
		const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
		broken = Object.assign(new Error("no lee@example.org"), { code: "EAUTH" });
		expect(await send()).toMatch(/refused the password/);
		expect(JSON.stringify(quiet.mock.calls)).not.toContain("lee@");
		quiet.mockRestore();
		expect((await load()).sent).toEqual([]);
		broken = null;
		const loaded = await load();
		const twice = [1, 2].map(() =>
			sendOutreach(database, loaded, words, NOW, {
				origin: "https://example.com",
				secret: SECRET,
				send: async (letter) => `<${letters.push(letter)}@x>`
			})
		);
		expect((await Promise.all(twice)).filter((r) => r === null)).toHaveLength(1);
		expect(letters).toHaveLength(1);
	});
});

describe("unsubscribing", () => {
	it("has its own links, which can't be swapped with a client's", () => {
		const token = createLeadStopToken(LEAD, SECRET);
		expect(readLeadStopToken(token, SECRET)).toBe(LEAD);
		expect(readStopToken(token, SECRET)).toBeNull();
		expect(readLeadStopToken(createStopToken(LEAD, SECRET), SECRET)).toBeNull();
	});

	it("stops every email to that address, whoever it's listed as", async () => {
		await db.query("insert into clients (id, name) values ($1, 'Cafe')", [CLIENT]);
		await db.query(
			"insert into contacts (client_id, name, email) values ($1, 'Lee', 'lee@example.org'), ($1, 'Al', 'al@example.org')",
			[CLIENT]
		);
		expect(await isLeadOff(database, LEAD)).toBe(false);
		await stopLead(database, LEAD, push);
		await stopLead(database, LEAD, push);
		expect(await isLeadOff(database, LEAD)).toBe(true);
		expect(told).toMatchObject([{ title: "Lee unsubscribed", url: `/leads/${LEAD}` }]);
		expect(await send()).toMatch(/unsubscribed/);
		const people = "select name, unsubscribed from contacts order by name";
		expect((await db.query(people)).rows).toEqual([
			{ name: "Al", unsubscribed: [] },
			{ name: "Lee", unsubscribed: ["all"] }
		]);
	});

	it("carries over to a contact added later, until they choose otherwise", async () => {
		await stopLead(database, LEAD, push);
		await db.query("insert into clients (id, name) values ($1, 'Cafe')", [CLIENT]);
		await db.query(
			"insert into contacts (client_id, name, email) values ($1, 'Lee', 'LEE@example.org')",
			[CLIENT]
		);
		const off = async () =>
			(await db.query<{ unsubscribed: string[] }>("select unsubscribed from contacts")).rows[0]
				.unsubscribed;
		expect(await off()).toEqual(["all"]);
		await db.exec("update contacts set unsubscribed = '{}'");
		await db.exec("update contacts set name = 'Lee B', email = 'lee@example.org'");
		expect(await off()).toEqual([]);
	});

	it("still works once the lead is deleted, without affecting them as a client", async () => {
		await db.exec(
			"insert into suppressions (email, asked) values ('lee@example.org', false); delete from leads"
		);
		expect(await isLeadOff(database, LEAD)).toBe(true);
		await expect(stopLead(database, LEAD, push)).resolves.toBeUndefined();
		expect(await isBlocked(database, "Lee@example.org")).toBe(true);
		await db.query("insert into clients (id, name) values ($1, 'Cafe')", [CLIENT]);
		await db.query(
			"insert into contacts (client_id, name, email) values ($1, 'Lee', 'lee@example.org')",
			[CLIENT]
		);
		expect((await db.query("select unsubscribed from contacts")).rows).toEqual([
			{ unsubscribed: [] }
		]);
	});

	it("counts a client who turned everything off", async () => {
		await db.query("insert into clients (id, name) values ($1, 'Cafe')", [CLIENT]);
		await db.query(
			"insert into contacts (client_id, name, email, unsubscribed) values ($1, 'Lee', 'lee@example.org', '{all}')",
			[CLIENT]
		);
		expect((await load()).blocked).toBe(true);
	});
});

describe("the contact form", () => {
	const enquiry = (changes: object = {}) =>
		Enquiry.parse({
			name: "Sam",
			email: "sam@example.org",
			message: "Hello",
			topic: "A website",
			...changes
		});
	const add = (changes?: object) => addEnquiry(database, enquiry(changes), NOW, push);
	const leads = async () =>
		(await db.query<Lead>("select * from leads where name <> 'Lee' order by created_at")).rows;

	it("adds a lead who can be answered, and tells Jacob", async () => {
		expect(await add()).toBe(true);
		expect(await leads()).toMatchObject([
			{ name: "Sam", stage: "new", basis: "asked", message: "About: A website\n\nHello" }
		]);
		expect(told).toMatchObject([{ title: "New enquiry from Sam", body: "A website" }]);
	});

	it("adds to a lead who's written before, and renews the reason for writing back", async () => {
		await add({ email: "LEE@example.org", name: "Lee" });
		const { lead } = await load();
		expect(lead).toMatchObject({ basis: "asked", basis_on: "2027-01-04", stage: "new" });
		expect(lead.message).toContain("Hello");
		expect(told[0].title).toBe("Lee wrote again");
		expect(await leads()).toEqual([]);
	});

	it("notes a client's message on the client, not as a lead", async () => {
		await db.query("insert into clients (id, name) values ($1, 'Cafe')", [CLIENT]);
		await db.query(
			"insert into contacts (client_id, name, email) values ($1, 'Sam', 'SAM@example.org')",
			[CLIENT]
		);
		await add();
		expect(await leads()).toEqual([]);
		const { rows } = await db.query("select last_heard_at from clients");
		expect(rows).toEqual([{ last_heard_at: NOW }]);
		expect(told[0].url).toBe(`/clients/${CLIENT}`);
	});

	it("cuts anything too long instead of losing it", async () => {
		expect(await add({ name: "x".repeat(400), message: "y".repeat(20_000) })).toBe(true);
		expect((await leads())[0].name).toHaveLength(200);
		expect(Enquiry.safeParse({ name: "", email: "a@example.org" }).success).toBe(false);
	});
});

it("reminds him to follow up once, on the day, in business hours", async () => {
	await db.exec("update leads set follow_up_on = '2027-01-11', stage = 'contacted'");
	const on = (moment: string) => followUps(database, new Date(moment), push);
	expect(await on("2027-01-08T19:00:00Z")).toEqual({ asked: 0, failed: 0 });
	expect(await on("2027-01-11T12:00:00Z")).toEqual({ asked: 0, failed: 0 });
	expect(await on("2027-01-11T19:00:00Z")).toEqual({ asked: 1, failed: 0 });
	expect(await on("2027-01-11T20:00:00Z")).toEqual({ asked: 0, failed: 0 });
	expect(told).toMatchObject([{ title: "Follow up with Lee?", body: "Lee's Cafe" }]);
	await db.exec("update leads set follow_up_on = '2027-01-12', stage = 'lost'");
	expect(await on("2027-01-12T19:00:00Z")).toEqual({ asked: 0, failed: 0 });
});
