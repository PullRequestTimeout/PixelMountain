// The hourly check on the real migrations, on days chosen here
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import type { OutgoingEmail } from "../src/lib/forms/messages.ts";
import { followUpQuestion } from "../src/lib/forms/follow-up.ts";
import { BY_EMAIL } from "../src/lib/forms/types.ts";
import {
	announce,
	clearNotifications,
	loadNotifications,
	markSeen
} from "../src/lib/server/notifications.ts";
import type { Notice } from "../src/lib/server/push.ts";
import { hourlyCheck, loadReminder, sendReminder } from "../src/lib/server/reminder-forms.ts";
import { createToken, hashToken } from "../src/lib/server/tokens.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const SECRET = "secret";
const CLIENT = "00000000-0000-4000-8000-000000000001";
const PROJECT = "00000000-0000-4000-8000-000000000002";
const FORM = "00000000-0000-4000-8000-000000000003";
// A Monday at 11am. BC is on UTC-7 all year
const MONDAY = "2027-01-04T18:00:00Z";
const THURSDAY = new Date("2027-01-07T19:00:00Z");

let db: PGlite;
let sent: { to: string; email: OutgoingEmail; key: string }[];
let asked: Notice[];
let refuse: string | null;
let devices: number;

const database = clientFor(() => db);
const sending = {
	origin: "https://example.com",
	secret: SECRET,
	send: async (to: string, email: OutgoingEmail, key: string) => {
		if (!refuse) sent.push({ to, email, key });
		return refuse;
	}
};
const check = (now: Date) =>
	hourlyCheck(database, now, {
		...sending,
		notify: async (notice) => (devices && asked.push(notice), devices)
	});
const approve = (when: Date) =>
	db.query("update form_requests set reminder_approved_at = $1", [when.toISOString()]);
const form = async () =>
	(await db.query<Record<string, unknown>>("select * from form_requests")).rows[0];

beforeEach(async () => {
	db = await createDatabase();
	[sent, asked, refuse, devices] = [[], [], null, 1];
	const questions = ["added-1", "added-2"].map((key) => followUpQuestion(key, "Files?", "link"));
	await db.query("insert into clients (id, name) values ($1, 'Test Bakery')", [CLIENT]);
	await db.query(
		"insert into projects (id, client_id, name, package) values ($1, $2, 'Site', 'pro')",
		[PROJECT, CLIENT]
	);
	await db.query(
		"insert into contacts (client_id, name, email) values ($1, 'Sam Smith', 'sam@example.com')",
		[CLIENT]
	);
	await db.query(
		`insert into form_requests (id, project_id, contact_id, title, questions, status, token_hash,
			sent_at, expires_at, reminders)
		 select $1, $2, id, 'Follow-up', $3, 'sent', $4, $5, '2027-01-08', true from contacts`,
		[FORM, PROJECT, JSON.stringify(questions), hashToken(createToken(FORM, SECRET)), MONDAY]
	);
	await db.query(
		`insert into project_items (project_id, request_id, key, label, status)
		 values ($1, $2, 'added-1', 'Menu', 'asked'), ($1, $2, 'added-2', 'Team', 'asked')`,
		[PROJECT, FORM]
	);
});

describe("the notification list", () => {
	const add = (key: string, url: string) =>
		announce(database, { key, client_id: CLIENT, title: key, body: "", url }, async (notice) => {
			asked.push(notice);
			return 1;
		});
	const unseen = async () =>
		(await loadNotifications(database)).filter((n) => !n.seen_at).map((n) => n.title);

	it("counts what hasn't been seen, for the badge", async () => {
		await add("one", "/a");
		await add("two", "/b");
		expect(asked.map((n) => n.unseen)).toEqual([1, 2]);
		expect(await markSeen(database, { url: "/a" })).toBe(true);
		expect(await unseen()).toEqual(["two"]);
	});

	it("leaves one that arrived after the list was opened", async () => {
		await add("one", "/a");
		const [shown] = await loadNotifications(database);
		await add("two", "/b");
		await markSeen(database, { until: shown.created_at });
		expect(await unseen()).toEqual(["two"]);
	});

	it("can be cleared one at a time, or up to the newest one shown", async () => {
		for (const key of ["one", "two", "three"]) await add(key, "/a");
		const [three, two] = await loadNotifications(database);
		expect(await clearNotifications(database, { id: two.id })).toBe(true);
		expect(await unseen()).toEqual(["three", "one"]);
		await add("four", "/a");
		expect(await clearNotifications(database, { until: three.created_at })).toBe(true);
		expect(await unseen()).toEqual(["four"]);
	});

	it("goes when the client is deleted", async () => {
		await add("one", "/a");
		await db.query("delete from clients");
		expect(await loadNotifications(database)).toEqual([]);
	});
});

describe("the hourly check", () => {
	it("doesn't list a reminder again once it's cleared, even if no device got it", async () => {
		let pushes = 0;
		const unreachable = (day: string) =>
			hourlyCheck(database, new Date(day), {
				...sending,
				notify: async () => (pushes++, 0)
			});
		await unreachable("2027-01-07T18:00:00Z");
		await unreachable("2027-01-07T19:00:00Z");
		expect(pushes).toBe(2);
		const [shown] = await loadNotifications(database);
		expect(await clearNotifications(database, { id: shown.id })).toBe(true);
		await unreachable("2027-01-07T20:00:00Z");
		expect(await loadNotifications(database)).toEqual([]);
		expect(pushes).toBe(2);
	});

	it("asks Jacob once, and sends the client nothing until he says yes", async () => {
		expect(await check(new Date("2027-01-07T17:00:00Z"))).toMatchObject({ asked: 0 });
		expect(await check(THURSDAY)).toEqual({ sent: 0, asked: 1, failed: 0 });
		expect(asked[0]).toEqual({
			title: "Still waiting on Sam Smith?",
			body: "Menu and Team for Test Bakery. Tap to check, then send a reminder.",
			url: `/reminders/${FORM}`,
			unseen: 1
		});
		for (const day of ["2027-01-07T20:00:00Z", "2027-01-20T18:00:00Z"])
			expect(await check(new Date(day))).toEqual({ sent: 0, asked: 0, failed: 0 });
		expect(sent).toEqual([]);
	});

	it("sends an approved one once, in business hours, with a link that works", async () => {
		await approve(new Date("2027-01-09T04:00:00Z"));
		expect(await check(new Date("2027-01-09T18:00:00Z"))).toMatchObject({ sent: 0 }); // Saturday
		const monday = new Date("2027-01-11T16:00:00Z");
		expect(await check(monday)).toEqual({ sent: 1, asked: 0, failed: 0 });
		expect(await check(monday)).toEqual({ sent: 0, asked: 0, failed: 0 });
		expect(sent).toHaveLength(1);
		expect(sent[0].to).toBe("sam@example.com");
		expect(sent[0].email.url).toBe(`https://example.com/f/${createToken(FORM, SECRET)}`);
		const { reminders_sent, reminder_approved_at, expires_at } = await form();
		expect([reminders_sent, reminder_approved_at]).toEqual([1, null]);
		expect(new Date(expires_at as string) > new Date("2027-02-01")).toBe(true);
	});

	it("doesn't send an approved one if they answer first", async () => {
		await approve(new Date("2027-01-09T04:00:00Z"));
		await db.query("update clients set last_heard_at = '2027-01-10T18:00:00Z'");
		expect(await check(new Date("2027-01-11T18:00:00Z"))).toEqual({ sent: 0, asked: 0, failed: 0 });
		// Then asks him again, rather than relying on the old yes
		expect(await check(new Date("2027-01-13T18:30:00Z"))).toMatchObject({ sent: 0, asked: 1 });
	});

	it("puts everything back if the email doesn't send", async () => {
		await approve(THURSDAY);
		refuse = "The email didn't send.";
		expect(await check(THURSDAY)).toEqual({ sent: 0, asked: 0, failed: 1 });
		expect(await form()).toMatchObject({ reminders_sent: 0, last_reminder_at: null });
		refuse = null;
		expect(await check(THURSDAY)).toMatchObject({ sent: 1 });
	});

	it("can't send the same one twice at once", async () => {
		const loaded = await loadReminder(database, FORM);
		if (!loaded || "problem" in loaded) throw new Error("Not loaded");
		const results = await Promise.all(
			[1, 2].map(() => sendReminder(database, loaded, THURSDAY, sending))
		);
		expect(results.filter((r) => r === null)).toHaveLength(1);
		expect(sent).toHaveLength(1);
	});

	it("tries again when no device got the notification", async () => {
		devices = 0;
		expect(await check(THURSDAY)).toMatchObject({ asked: 0 });
		devices = 1;
		expect(await check(THURSDAY)).toMatchObject({ asked: 1 });
		// It was in the list from the start, and only once
		const { rows } = await db.query("select title, client_id, seen_at from notifications");
		expect(rows).toEqual([
			{ title: "Still waiting on Sam Smith?", client_id: CLIENT, seen_at: null }
		]);
	});

	it("stops once everything's in, and hands over after 2", async () => {
		await db.query("update form_requests set reminders_sent = 2, last_reminder_at = sent_at");
		await check(new Date("2027-01-08T19:00:00Z"));
		expect(asked[0].title).toBe("Sam Smith hasn't answered");
		await approve(new Date("2027-01-11T18:00:00Z"));
		expect(await check(new Date("2027-01-11T19:00:00Z"))).toMatchObject({ sent: 0 });
		await db.query("update form_requests set reminders_sent = 0, last_reminder_at = null");
		await db.query("update project_items set status = 'received'");
		expect(await check(new Date("2027-01-12T18:00:00Z"))).toEqual({ sent: 0, asked: 0, failed: 0 });
	});

	it("tells Jacob they haven't answered, instead of asking, once they've turned reminders off", async () => {
		await approve(THURSDAY);
		await db.query("update contacts set unsubscribed = '{reminders}'");
		expect(await check(THURSDAY)).toEqual({ sent: 0, asked: 0, failed: 0 });
		expect(await check(new Date("2027-01-08T19:00:00Z"))).toEqual({ sent: 0, asked: 1, failed: 0 });
		expect(asked[0]).toMatchObject({
			title: "Sam Smith hasn't answered",
			body: "They've unsubscribed from reminders for Test Bakery. Tap to choose what's next."
		});
		const loaded = await loadReminder(database, FORM);
		if (!loaded || "problem" in loaded) throw new Error("Not loaded");
		expect(await sendReminder(database, loaded, THURSDAY, sending)).toMatch(/unsubscribed/);
		expect(sent).toEqual([]);
	});

	it("doesn't send to an address that bounced", async () => {
		await approve(THURSDAY);
		await db.query("update contacts set email_failed = 'bounced'");
		expect(await check(THURSDAY)).toEqual({ sent: 0, asked: 0, failed: 1 });
		expect(sent).toEqual([]);
	});

	it("still sends reminders to someone who only turned off new questions", async () => {
		await approve(THURSDAY);
		await db.query("update contacts set unsubscribed = '{questions}'");
		expect(await check(THURSDAY)).toMatchObject({ sent: 1 });
		expect(sent[0].email.unsubscribe).toMatch(
			/^https:\/\/example.com\/unsubscribe\/[\w-]+\.[\w-]{32}$/
		);
	});

	it("chases only the files they said they'd email", async () => {
		await db.query("update form_requests set status = 'done', completed_at = sent_at");
		await db.query(
			`insert into form_answers (request_id, question_id, value) values ($1, 'added-1', $2)`,
			[FORM, JSON.stringify({ url: "", instead: BY_EMAIL })]
		);
		await check(THURSDAY);
		expect(asked[0].body).toContain("Menu for Test Bakery");
		await approve(THURSDAY);
		await check(THURSDAY);
		expect(sent[0].email.subject).toBe("Your files");
		expect(JSON.stringify(sent[0].email)).not.toContain("Menu");
	});
});
