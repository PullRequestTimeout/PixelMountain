// Jacob's mailbox: sending and reading over real connections to small stand-in servers, and what's
// recorded from the headers
import type { PGlite } from "@electric-sql/pglite";
import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readHeaders, sendLetter, type Account, type Header } from "../src/lib/server/mailbox.ts";
import { recordMail } from "../src/lib/server/replies.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const ME = "hello@example.com";
const crlf = (lines: string[]) => lines.join("\r\n") + "\r\n";

// Just enough of each protocol for one conversation
const smtp: { envelope: string[]; data: string } = { envelope: [], data: "" };
function smtpServer(socket: Socket) {
	let inData = false;
	let buffer = "";
	socket.write("220 test\r\n");
	socket.on("error", () => {});
	socket.on("data", (chunk) => {
		buffer += chunk;
		if (inData) {
			if (!buffer.endsWith("\r\n.\r\n")) return;
			smtp.data = buffer;
			[buffer, inData] = ["", false];
			socket.write("250 kept\r\n");
			return;
		}
		for (;;) {
			const end = buffer.indexOf("\r\n");
			if (end < 0) return;
			const line = buffer.slice(0, end);
			buffer = buffer.slice(end + 2);
			if (/^EHLO/i.test(line)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
			else if (/^AUTH/i.test(line)) {
				const [, user, pass] = Buffer.from(line.split(" ")[2], "base64").toString().split("\0");
				socket.write(user === ME && pass === "right" ? "235 in\r\n" : "535 no\r\n");
			} else if (/^(MAIL|RCPT)/i.test(line)) {
				smtp.envelope.push(line);
				socket.write("250 ok\r\n");
			} else if (/^DATA/i.test(line)) {
				inData = true;
				socket.write("354 go\r\n");
			} else socket.write(/^QUIT/i.test(line) ? "221 bye\r\n" : "250 ok\r\n");
		}
	});
}

const imap: { log: string[]; kept: string } = { log: [], kept: "" };
const mail = {
	INBOX: [
		{ from: ["Sam", "Sam", "example.org"], date: "Mon, 04 Jan 2027 10:00:00 -0800", extra: "" },
		{
			from: ["Out", "away", "example.org"],
			date: "Mon, 04 Jan 2027 11:00:00 -0800",
			extra: "Auto-Submitted: auto-replied\r\n"
		},
		{
			from: ["News", "news", "example.org"],
			date: "Mon, 04 Jan 2027 12:00:00 -0800",
			extra: "Precedence: bulk\r\n"
		}
	],
	Sent: [
		{ from: ["Me", "hello", "example.com"], date: "Tue, 05 Jan 2027 09:00:00 -0800", extra: "" }
	]
};
function imapServer(socket: Socket) {
	let folder: keyof typeof mail = "INBOX";
	let literal: { tag: string; left: number } | null = null;
	let buffer = "";
	socket.on("error", () => {});
	socket.write("* OK [CAPABILITY IMAP4rev1] ready\r\n");
	socket.on("data", (chunk) => {
		buffer += chunk.toString("latin1");
		for (;;) {
			if (literal) {
				if (buffer.length < literal.left + 2) return;
				imap.kept = buffer.slice(0, literal.left);
				buffer = buffer.slice(literal.left + 2);
				socket.write(`${literal.tag} OK done\r\n`);
				literal = null;
			}
			const end = buffer.indexOf("\r\n");
			if (end < 0) return;
			const line = buffer.slice(0, end);
			buffer = buffer.slice(end + 2);
			imap.log.push(line);
			const [tag, command] = line.split(" ");
			const reply = (...lines: string[]) => socket.write(crlf([...lines, `${tag} OK done`]));
			const size = line.match(/\{(\d+)\}$/);
			if (/^APPEND$/i.test(command) && size) {
				literal = { tag, left: Number(size[1]) };
				socket.write("+ go\r\n");
				continue;
			}
			if (/^LOGIN$/i.test(command) && !line.includes("right")) {
				socket.write(`${tag} NO [AUTHENTICATIONFAILED] no\r\n`);
			} else if (/^CAPABILITY$/i.test(command)) reply("* CAPABILITY IMAP4rev1");
			// Asks what every folder's name starts with
			else if (/^LIST "" ""$/i.test(line.slice(tag.length + 1)))
				reply('* LIST (\\Noselect) "/" ""');
			else if (/^LIST$/i.test(command))
				reply('* LIST (\\HasNoChildren) "/" INBOX', '* LIST (\\HasNoChildren \\Sent) "/" Sent');
			else if (/^(SELECT|EXAMINE)$/i.test(command)) {
				folder = line.includes("Sent") ? "Sent" : "INBOX";
				reply(
					`* ${mail[folder].length} EXISTS`,
					"* FLAGS (\\Seen)",
					"* OK [UIDVALIDITY 1] ok",
					`* OK [UIDNEXT ${mail[folder].length + 1}] ok`
				);
			} else if (/^UID$/i.test(command) && / SEARCH /i.test(line))
				reply(`* SEARCH ${mail[folder].map((_, i) => i + 1).join(" ")}`);
			else if (/^UID$/i.test(command) && / FETCH /i.test(line))
				reply(
					...mail[folder].map(({ from: [name, box, host], date, extra }, i) => {
						const person = (...[n, b, h]: string[]) => `(("${n}" NIL "${b}" "${h}"))`;
						const to = folder === "Sent" ? person("Sam", "sam", "example.org") : "NIL";
						const who = person(name, box, host);
						const headers = `${extra}\r\n`;
						return `* ${i + 1} FETCH (UID ${i + 1} ENVELOPE ("${date}" "Private subject" ${who} ${who} ${who} ${to} NIL NIL NIL "<${i}@x>") BODY[HEADER.FIELDS (AUTO-SUBMITTED PRECEDENCE X-AUTOREPLY)] {${headers.length}}\r\n${headers})`;
					})
				);
			else if (/^LOGOUT$/i.test(command)) {
				reply("* BYE");
				socket.end();
			} else reply();
		}
	});
}

let servers: Server[];
let account: Account;
beforeAll(async () => {
	servers = [createServer(smtpServer), createServer(imapServer)];
	const ports = await Promise.all(
		servers.map(
			(s) =>
				new Promise<number>((resolve) =>
					s.listen(0, "127.0.0.1", () => resolve((s.address() as AddressInfo).port))
				)
		)
	);
	const at = (port: number) => ({ host: "127.0.0.1", port, secure: false });
	account = { user: ME, password: "right", smtp: at(ports[0]), imap: at(ports[1]) };
});
afterAll(() => servers.forEach((s) => s.close()));

describe("the mailbox", () => {
	it("sends from his own address, in the same conversation, and keeps a copy", async () => {
		const id = await sendLetter(account, {
			to: "lead@example.org",
			subject: "Hello",
			text: "Hi there",
			headers: { "List-Unsubscribe": "<https://example.com/u>" },
			after: "<first@x>"
		});
		expect(smtp.envelope).toEqual([`MAIL FROM:<${ME}>`, "RCPT TO:<lead@example.org>"]);
		for (const line of [
			`From: Jacob at Pixel Mountain <${ME}>`,
			"In-Reply-To: <first@x>",
			"List-Unsubscribe: <https://example.com/u>",
			`Message-ID: ${id}`
		])
			expect(smtp.data).toContain(line);
		expect(imap.kept).toContain(`Message-ID: ${id}`);
		expect(imap.log.find((l) => l.includes("APPEND"))).toMatch(/APPEND "?Sent"? \(\\Seen\)/);
	});

	it("says so when the password is wrong", async () => {
		const wrong = { ...account, password: "wrong" };
		await expect(readHeaders(wrong, new Date("2027-01-01"))).rejects.toThrow();
		const letter = { to: "a@example.org", subject: "x", text: "x", headers: {} };
		await expect(sendLetter(wrong, letter)).rejects.toThrow();
	});

	it("reads who wrote and when, without opening or changing anything", async () => {
		imap.log = [];
		expect(await readHeaders(account, new Date("2027-01-01"))).toEqual([
			{ sent: false, people: ["sam@example.org"], at: new Date("2027-01-04T18:00:00Z") },
			{ sent: true, people: ["sam@example.org"], at: new Date("2027-01-05T17:00:00Z") }
		]);
		const commands = imap.log.join("\n");
		expect(commands).toMatch(/EXAMINE/);
		expect(commands).not.toMatch(/ SELECT | STORE |BODY\[\]|BODY\[TEXT|RFC822(?!\.SIZE)/);
	});
});

describe("what's recorded", () => {
	const CLIENT = "00000000-0000-4000-8000-000000000001";
	const NOW = new Date("2027-01-06T18:00:00Z");
	let db: PGlite;
	const database = clientFor(() => db);
	const header = (address: string, at: string, sent = false): Header => ({
		sent,
		people: [address],
		at: new Date(at)
	});
	const run = (...headers: Header[]) => recordMail(database, headers, ME, NOW);
	const client = async () =>
		(await db.query<Record<string, Date | null>>("select * from clients")).rows[0];

	beforeEach(async () => {
		db = await createDatabase();
		await db.query("insert into clients (id, name) values ($1, 'Test Bakery')", [CLIENT]);
		await db.query(
			`insert into contacts (client_id, name, email) values
			 ($1, 'Sam', 'Sam@Example.org'), ($1, 'Alex', 'alex@example.org')`,
			[CLIENT]
		);
		await db.query(
			`insert into leads (name, email, basis, basis_on, stage, follow_up_on, created_at)
			 values ('Lee', 'lee@example.org', 'published', '2027-01-01', 'contacted', '2027-01-08', '2027-01-02')`
		);
	});

	it("notes a client's reply once", async () => {
		const reply = header("sam@example.org", "2027-01-05T18:00:00Z");
		expect(await run(reply)).toEqual({ heard: 1, failed: 0 });
		expect(await run(reply)).toEqual({ heard: 0, failed: 0 });
		expect((await client()).last_heard_at).toEqual(reply.at);
		const log = await db.query("select kind, detail from activity");
		expect(log.rows).toEqual([{ kind: "replied", detail: { name: "Sam" } }]);
	});

	it("notes his own emails to them, which isn't hearing from them", async () => {
		await run(header("alex@example.org", "2027-01-05T18:00:00Z", true));
		expect(await client()).toMatchObject({
			last_heard_at: null,
			last_contacted_at: new Date("2027-01-05T18:00:00Z")
		});
	});

	it("moves a lead who replies along, and stops the follow-up", async () => {
		await run(header("lee@example.org", "2027-01-05T18:00:00Z"));
		const { rows } = await db.query("select stage, follow_up_on, last_reply_at from leads");
		expect(rows).toEqual([
			{ stage: "talking", follow_up_on: null, last_reply_at: new Date("2027-01-05T18:00:00Z") }
		]);
	});

	it("ignores strangers, himself, emails from before a lead was added, and clocks set ahead", async () => {
		await db.query("update contacts set email = $1 where name = 'Alex'", [ME]);
		const old = header("lee@example.org", "2027-01-01T18:00:00Z");
		const mine = header(ME, "2027-01-05T18:00:00Z");
		expect(await run(old, mine, header("x@example.org", "2027-01-05T18:00:00Z"))).toMatchObject({
			heard: 0
		});
		await run(header("sam@example.org", "2030-01-01T00:00:00Z"));
		expect((await client()).last_heard_at).toEqual(NOW);
	});
});
