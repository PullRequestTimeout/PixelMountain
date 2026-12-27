import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import passOn from "../netlify/functions/unsubscribe.ts";
import { filesReminder, invite } from "../src/lib/forms/messages.ts";
import {
	emailHtml,
	emailPreview,
	emailText,
	unsubscribeHeaders
} from "../src/lib/forms/email-html.ts";
import type { Notice } from "../src/lib/server/push.ts";
import {
	createStopToken,
	createToken,
	isTokenShaped,
	readStopToken,
	unsubscribeLink
} from "../src/lib/server/tokens.ts";
import { changeEmails, findContact } from "../src/lib/server/unsubscribe.ts";
import { isOff, whatStillArrives, type Unsubscribed } from "../src/lib/unsubscribe.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const SECRET = "secret";
const CLIENT = "00000000-0000-4000-8000-000000000001";
const SAM = "00000000-0000-4000-8000-000000000002";
const ALEX = "00000000-0000-4000-8000-000000000003";
const token = createStopToken(SAM, SECRET);

describe("unsubscribe links", () => {
	it("open only the contact they were made for", () => {
		expect(readStopToken(token, SECRET)).toBe(SAM);
		expect(readStopToken(token.replace(SAM, ALEX), SECRET)).toBeNull();
		expect(readStopToken(token, "another secret")).toBeNull();
		for (const wrong of ["", ".", SAM, `${SAM}.`, `${token}x`, `x.${token.split(".")[1]}`, "é.é"])
			expect(readStopToken(wrong, SECRET)).toBeNull();
	});

	it("can't be swapped with a form's, even for the same id", () => {
		expect(readStopToken(`${SAM}.${createToken(SAM, SECRET)}`, SECRET)).toBeNull();
		expect(token.split(".")[1]).not.toBe(createToken(SAM, SECRET));
		expect(isTokenShaped(token)).toBe(false);
	});
});

describe("turning emails off", () => {
	let db: PGlite;
	let told: Notice[];
	const database = clientFor(() => db);
	const save = async (...chosen: Unsubscribed) =>
		changeEmails(database, await findContact(database, token, SECRET), chosen, async (notice) =>
			told.push(notice)
		);
	const saved = async () =>
		(await db.query<{ unsubscribed: string[] }>("select unsubscribed from contacts order by name"))
			.rows;

	beforeEach(async () => {
		db = await createDatabase();
		told = [];
		await db.query("insert into clients (id, name) values ($1, 'Test Bakery')", [CLIENT]);
		await db.query(
			"insert into contacts (id, client_id, name) values ($2, $1, 'Sam'), ($3, $1, 'Alex')",
			[CLIENT, SAM, ALEX]
		);
	});

	it("changes one person, and tells Jacob each time something is turned off", async () => {
		await save("reminders");
		expect(await saved()).toEqual([{ unsubscribed: [] }, { unsubscribed: ["reminders"] }]);
		await save("reminders");
		await save("questions", "reminders");
		await save();
		await save("reminders");
		await save("all", "reminders");
		await save("questions");
		expect(told.map((n) => n.title)).toEqual([
			"Sam unsubscribed from reminders",
			"Sam unsubscribed from new questions",
			"Sam unsubscribed from reminders",
			"Sam unsubscribed from all emails"
		]);
		expect(told[0]).toMatchObject({ url: `/clients/${CLIENT}` });
		expect(told[0].body).toContain("Test Bakery");
		const { rows } = await db.query("select title from notifications");
		expect(rows).toHaveLength(4);
		const log = await db.query<{ kind: string }>("select kind from activity order by id");
		expect(log.rows.filter((r) => r.kind === "resubscribed")).toHaveLength(2);
	});

	it("refuses a wrong link, a deleted contact and an unknown kind", async () => {
		await expect(findContact(database, "nonsense", SECRET)).rejects.toMatchObject({ status: 404 });
		await db.query("delete from contacts where id = $1", [SAM]);
		await expect(findContact(database, token, SECRET)).rejects.toMatchObject({ status: 404 });
		await expect(db.query(`update contacts set unsubscribed = '{"other"}'`)).rejects.toThrow(
			/check constraint/
		);
	});

	it("says what will and won't arrive", () => {
		expect(isOff(["all"], "reminders")).toBe(true);
		expect(isOff(["questions"], "reminders")).toBe(false);
		expect(whatStillArrives(["reminders"])).toBe(
			"You won't get reminders. You'll still get new questions, updates and follow-ups."
		);
		expect(whatStillArrives(["reminders", "questions"])).toBe(
			"You won't get reminders or new questions. You'll still get anything else."
		);
		expect(whatStillArrives(["all"])).toMatch(/^You won't get any more/);
	});
});

describe("the email", () => {
	const url = "https://example.com/f/x";
	const footer = {
		website: true,
		unsubscribe: unsubscribeLink(SAM, "https://example.com", SECRET)
	};
	const email = {
		...invite({ name: `<b>&"`, business: "Test Bakery", count: 2, url, website: true }),
		...footer
	};

	it("escapes what it's given", () => {
		const html = emailHtml(email);
		expect(html).not.toContain("<b>");
		expect(html).toContain("Hi &#60;b&#62;&#38;&#34;,");
	});

	it("has the link in full, why they got it, the address and a way out, in both versions", () => {
		for (const version of [emailHtml(email), emailText(email)])
			for (const part of [
				url,
				footer.unsubscribe,
				"is working on your website",
				"PO Box 2242",
				"Jacob"
			])
				expect(version).toContain(part);
		expect(emailText({ ...email, website: false })).toContain("working on a project for you");
	});

	it("gives an address instead of a mailto link", () => {
		const files = { ...filesReminder({ name: "Sam", items: ["logo"] }), ...footer };
		expect(emailText(files)).toContain("Reply with files: hello@pixelmountain.ca\n");
		expect(emailHtml(files)).not.toContain(">mailto:");
	});

	it("can't be followed anywhere from its preview", () => {
		expect(emailPreview(email)).not.toContain("href");
	});
});

describe("a mail app's own unsubscribe button", () => {
	afterEach(() => vi.unstubAllGlobals());
	const headers = unsubscribeHeaders({
		...invite({ name: "Sam", business: "Test Bakery", count: 1, url: "", website: true }),
		website: true,
		unsubscribe: unsubscribeLink(SAM, "https://example.com", SECRET)
	});
	const address = headers["List-Unsubscribe"].slice(1, -1);

	it("passes the token to the app as JSON", async () => {
		const send = vi.fn(async () => new Response(null, { status: 204 }));
		vi.stubGlobal("fetch", send);
		const body = new URLSearchParams("List-Unsubscribe=One-Click");
		expect((await passOn(new Request(address, { method: "POST", body }))).status).toBe(204);
		expect(send).toHaveBeenCalledWith(
			"https://example.com/api/unsubscribe",
			expect.objectContaining({ body: JSON.stringify({ token }) })
		);
	});

	it("only shows the page when it's opened as a link", async () => {
		const send = vi.fn();
		vi.stubGlobal("fetch", send);
		const { status, headers } = await passOn(new Request(address));
		expect([status, headers.get("location")]).toEqual([
			303,
			`https://example.com/unsubscribe/${token}`
		]);
		expect(send).not.toHaveBeenCalled();
	});
});
