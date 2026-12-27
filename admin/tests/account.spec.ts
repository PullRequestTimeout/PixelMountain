// Devices, bounced emails, webhooks and upkeep, on the real migrations
import { createHmac } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deviceName } from "../src/lib/device.ts";
import { recordBounce } from "../src/lib/server/bounces.ts";
import { recogniseDevice } from "../src/lib/server/devices.ts";
import { readDomain, readRegistrar, registryFor } from "../src/lib/server/domain.ts";
import type { Notice } from "../src/lib/server/push.ts";
import { upkeep } from "../src/lib/server/upkeep.ts";
import { isSigned } from "../src/lib/server/webhooks.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

// The switch is an environment variable, which only exists in the app
vi.mock("$app/env/private", () => ({ COLLECT_LOGINS: "on" }));

const CONTACT = "00000000-0000-4000-8000-000000000009";
const MAC =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const HOME_SCREEN =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

let db: PGlite;
let pushed: Notice[];
const database = clientFor(() => db);
const push = async (notice: Notice) => pushed.push(notice);

beforeEach(async () => {
	db = await createDatabase();
	pushed = [];
	await db.exec("insert into clients (name) values ('Test Bakery')");
	await db.query(
		"insert into contacts (id, client_id, name, email) select $1, id, 'Sam Smith', 'sam@example.com' from clients",
		[CONTACT]
	);
});

it("names browsers", () => {
	expect(deviceName(MAC)).toBe("Chrome on a Mac");
	expect(deviceName(HOME_SCREEN)).toBe("the Home Screen app on an iPhone");
	expect(deviceName(`${HOME_SCREEN} Version/18.7 Safari/604.1`)).toBe("Safari on an iPhone");
	expect(deviceName(`${MAC} Edg/143.0`)).toBe("Edge on a Mac");
	expect(deviceName("")).toBe("A browser");
});

describe("a sign-in", () => {
	it("is pointed out the first time a browser is used, and never again", async () => {
		const id = await recogniseDevice(database, undefined, MAC, push);
		expect(pushed).toHaveLength(1);
		expect(pushed[0]).toMatchObject({ title: "New sign-in", url: "/account" });
		expect(pushed[0].body).toContain("Chrome on a Mac");
		expect(await recogniseDevice(database, id, MAC, push)).toBe(id);
		expect(pushed).toHaveLength(1);
		// Only a hash is kept
		const { rows } = await db.query("select * from devices");
		expect(rows).toHaveLength(1);
		expect(JSON.stringify(rows)).not.toContain(id);
	});

	it("is pointed out for a made-up cookie, or one that can't be remembered", async () => {
		expect(await recogniseDevice(database, "x".repeat(43), MAC, push)).not.toBe("x".repeat(43));
		await db.exec("drop table devices");
		await recogniseDevice(database, undefined, MAC, push);
		expect(pushed).toHaveLength(2);
	});
});

describe("a bounced email", () => {
	const report = (type: string, change: object = {}) => ({
		type,
		data: { to: ["Sam@example.com"], tags: { contact: CONTACT }, ...change }
	});
	const failed = async () =>
		(await db.query<{ email_failed: string }>("select email_failed from contacts")).rows[0]
			.email_failed;

	it("is noted on the contact, and Jacob is told", async () => {
		const permanent = { bounce: { type: "Permanent" } };
		expect(await recordBounce(database, "1", report("email.bounced", permanent), push)).toBe(true);
		expect(await failed()).toBe("bounced");
		expect(pushed[0].title).toBe("Your email to Sam Smith bounced");
		await recordBounce(database, "1", report("email.bounced", permanent), push);
		expect((await db.query("select * from notifications")).rows).toHaveLength(1);
	});

	it("covers spam reports and blocked addresses", async () => {
		await recordBounce(database, "1", report("email.complained"), push);
		expect(await failed()).toBe("spam");
		await recordBounce(database, "2", report("email.suppressed"), push);
		expect(await failed()).toBe("bounced");
	});

	it("is ignored when it's temporary, from the public site, or for an old address", async () => {
		const ignored = [
			report("email.bounced", { bounce: { type: "Temporary" } }),
			report("email.delivered"),
			report("email.bounced", { tags: undefined }),
			report("email.bounced", { to: ["old@example.com"] }),
			{},
			null
		];
		for (const sent of ignored) expect(await recordBounce(database, "1", sent, push)).toBe(true);
		expect(await failed()).toBeNull();
		expect(pushed).toEqual([]);
	});

	it("is sent again by Resend if it couldn't be saved", async () => {
		await db.exec("alter table contacts drop column email_failed");
		expect(await recordBounce(database, "1", report("email.complained"), push)).toBe(false);
	});
});

describe("webhook signatures", () => {
	// The example in Resend's and Svix's docs. Its prefix is separate so GitHub doesn't report a leak
	const secret = ["whsec", "MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"].join("_");
	const body = '{"test": 2432232314}';
	const at = new Date(1614265330 * 1000);
	const headers = (change: Record<string, string> = {}) =>
		new Headers({
			"svix-id": "msg_p5jXN8AQM9LWM0D4loKWxJek",
			"svix-timestamp": "1614265330",
			"svix-signature": "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
			...change
		});

	it("accept the documented example", () => {
		expect(isSigned(body, headers(), secret, at)).toBe(true);
		const two = { "svix-signature": `v1,AAAA ${headers().get("svix-signature")}` };
		expect(isSigned(body, headers(two), secret, at)).toBe(true);
	});

	it("refuse anything changed, unsigned or old", () => {
		expect(isSigned(`${body} `, headers(), secret, at)).toBe(false);
		expect(isSigned(body, headers({ "svix-id": "other" }), secret, at)).toBe(false);
		expect(isSigned(body, headers({ "svix-signature": "" }), secret, at)).toBe(false);
		expect(isSigned(body, new Headers(), secret, at)).toBe(false);
		expect(isSigned(body, headers(), secret, new Date(at.getTime() + 301_000))).toBe(false);
	});

	it("refuse an empty secret, even when signed with one", () => {
		const forged = createHmac("sha256", "")
			.update(`msg_p5jXN8AQM9LWM0D4loKWxJek.1614265330.${body}`)
			.digest("base64");
		expect(isSigned(body, headers({ "svix-signature": `v1,${forged}` }), "whsec_", at)).toBe(false);
	});
});

describe("upkeep", () => {
	it("deletes logins when their time is up, even on a weekend", async () => {
		await db.query(
			`with p as (insert into projects (client_id, name) select id, 'Site' from clients returning id)
			 insert into credentials (project_id, label, ciphertext, created_at, expires_at)
			 select p.id, l.label, $1, '2027-01-01', l.ends::timestamptz from p,
			 (values ('old', '2027-01-09T17:00:00Z'), ('new', '2027-01-20')) as l(label, ends)`,
			["-----BEGIN AGE ENCRYPTED FILE-----\nx"]
		);
		// A Saturday
		expect(await upkeep(database, new Date("2027-01-09T18:00:00Z"), push)).toEqual({ failed: 0 });
		expect((await db.query("select label from credentials")).rows).toEqual([{ label: "new" }]);
		expect(pushed).toEqual([]);
	});

	it("reminds Jacob to make a backup once a month", async () => {
		for (const day of ["2027-01-04", "2027-01-05", "2027-01-29", "2027-02-01"])
			await upkeep(database, new Date(`${day}T18:00:00Z`), push);
		expect(pushed.map((n) => n.title)).toEqual(["Time for a backup", "Time for a backup"]);
	});
});

describe("domains", () => {
	it("are read from whatever was pasted", () => {
		expect(readDomain(" https://www.Example.ca/about?x=1 ")).toBe("example.ca");
		expect(readDomain("shop.example.co.uk")).toBe("shop.example.co.uk");
		for (const bad of ["", "example", "localhost", "127.0.0.1", "[::1]", "a b.ca", "../x"])
			expect(readDomain(bad), bad).toBeNull();
	});

	it("are looked up at the registry for their ending", () => {
		const list = {
			services: [
				[
					["com", "net"],
					["http://a.example/", "https://a.example/"]
				],
				[["old"], ["http://b.example/"]]
			] as [string[], string[]][]
		};
		expect(registryFor(list, "shop.example.net")).toBe("https://a.example/");
		expect(registryFor(list, "example.old")).toBeNull();
		expect(registryFor(list, "example.zz")).toBeNull();
	});

	it("show the registrar and when it runs out", () => {
		const card = (fn: string) =>
			[
				"vcard",
				[
					["fn", {}, "text", fn],
					["url", {}, "uri", "https://www.namecheap.com/"]
				]
			] as never;
		expect(
			readRegistrar({
				entities: [
					{ roles: ["registrant"], vcardArray: card("A person") },
					{ roles: ["registrar"], vcardArray: card("Go Get Canada Ltd.") }
				],
				events: [{ eventAction: "expiration", eventDate: "2027-05-12T19:10:55Z" }]
			})
		).toEqual({ registrar: "Go Get Canada Ltd. (namecheap.com)", expires: "2027-05-12" });
		expect(readRegistrar({})).toEqual({ registrar: "", expires: "" });
	});
});
