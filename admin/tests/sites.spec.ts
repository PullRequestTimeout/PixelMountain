// The site checks and reports, on the real migrations. Nothing here contacts a real site
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutgoingEmail } from "../src/lib/forms/messages.ts";
import { emailHtml, emailText } from "../src/lib/forms/email-html.ts";
import { finishMessage, loadMessage, messageCheck } from "../src/lib/server/messages.ts";
import {
	fixedIn,
	findVulnerable,
	isBefore,
	levelOf,
	readLock
} from "../src/lib/server/packages.ts";
import type { Notice } from "../src/lib/server/push.ts";
import { lastMonth, openReport } from "../src/lib/server/reports.ts";
import {
	checkEmail,
	checkFiles,
	checkHeaders,
	checkHttps,
	checkMixed,
	PATHS,
	runSecurityCheck
} from "../src/lib/server/security.ts";
import { careForSites, checkSecurity } from "../src/lib/server/site-care.ts";
import { checkSites } from "../src/lib/server/site-checks.ts";
import {
	checkAddress,
	describeProblem,
	fetchPage,
	isPublic,
	type Page
} from "../src/lib/server/site-fetch.ts";
import { SiteFields } from "../src/lib/server/site-fields.ts";
import type { Tools } from "../src/lib/server/site-tools.ts";
import { createReportToken, createStopToken } from "../src/lib/server/tokens.ts";
import { describeLength, describeReport, isClear, uptime } from "../src/lib/sites.ts";
import { clientFor } from "./local-client.ts";
import { createDatabase } from "./local-database.ts";

const at = (text: string) => new Date(`${text}:00Z`);
const page = (changes: Partial<Page> = {}): Page => ({
	url: "https://example.com/",
	status: 200,
	headers: {
		"strict-transport-security": "max-age=31536000",
		"content-security-policy": "default-src 'self'; frame-ancestors 'none'",
		"x-content-type-options": "nosniff",
		"referrer-policy": "same-origin"
	},
	body: "<!doctype html><title>Hi</title>",
	certificateExpires: "2027-06-01T00:00:00.000Z",
	...changes
});
const states = (results: { id: string; state: string; level?: string }[]) =>
	results.map((r) => [r.id, r.level ?? r.state]);

describe("which addresses can be contacted", () => {
	it("refuses anything that isn't public", () => {
		for (const address of [
			"127.0.0.1",
			"10.1.2.3",
			"172.20.0.1",
			"192.168.1.1",
			"169.254.169.254",
			"100.100.0.1",
			"0.0.0.0",
			"255.255.255.255",
			"::1",
			"::",
			"fe80::1",
			"fc00::1",
			"::ffff:127.0.0.1",
			"::ffff:8.8.8.8",
			"64:ff9b::7f00:1",
			"2002:7f00:1::",
			"nonsense"
		])
			expect(isPublic(address), address).toBe(false);
		for (const address of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700::1111"])
			expect(isPublic(address), address).toBe(true);
	});

	it("refuses plain IP addresses however they're written, ports, logins and other schemes", async () => {
		for (const url of [
			"https://127.0.0.1/",
			"http://2130706433/",
			"http://0x7f.1/",
			"http://[::1]/",
			"http://localhost/",
			"https://example.com:8080/",
			"https://a:b@example.com/",
			"file:///etc/passwd",
			"ftp://example.com/"
		])
			expect(() => checkAddress(url), url).toThrow();
		expect(checkAddress("https://example.com/about").href).toBe("https://example.com/about");
		await expect(fetchPage("http://127.0.0.1/")).rejects.toMatchObject({ code: "NOT_PUBLIC" });
	});

	it("refuses a name that points somewhere private", async () => {
		// Public DNS or not, this one always means this computer
		await expect(fetchPage("http://site.localhost/")).rejects.toThrow();
	});

	it("says what went wrong in words", () => {
		expect(describeProblem({ code: "CERT_HAS_EXPIRED" })).toBe("Its certificate has expired");
		expect(describeProblem({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" })).toMatch(/isn't valid/);
		expect(describeProblem({ name: "TimeoutError" })).toMatch(/too long/);
		expect(describeProblem({ code: "ENOTFOUND" })).toMatch(/domain/);
		expect(describeProblem(new Error())).toBe("It couldn't be reached");
	});
});

describe("adding a site", () => {
	const read = (url: string, repo = "") => SiteFields.safeParse({ url, repo });
	it("keeps only the home page, and www. where it's used", () => {
		expect(read("Example.ca/about?x=1").data?.url).toBe("https://example.ca");
		expect(read("http://www.example.ca").data?.url).toBe("https://www.example.ca");
		for (const url of ["", "localhost", "127.0.0.1", "not a site"])
			expect(read(url).success, url).toBe(false);
	});
	it("takes a pasted repository link", () => {
		expect(read("a.ca", "https://github.com/me/my.site.git").data?.repo).toBe("me/my.site");
		expect(read("a.ca", "me/site").data?.repo).toBe("me/site");
		for (const repo of ["site", "me/site/tree/main", "../..", "me/si te"])
			expect(read("a.ca", repo).success, repo).toBe(false);
	});
});

describe("packages", () => {
	it("reads names, versions and which are only build tools", () => {
		const packages = readLock({
			packages: {
				"": { version: "1.0.0" },
				"node_modules/a": { version: "1.0.0", dev: true },
				"node_modules/b/node_modules/a": { version: "1.0.0" },
				"node_modules/@x/y": { version: "2.0.0", dev: true },
				"node_modules/alias": { name: "real", version: "3.0.0" },
				"node_modules/linked": { link: true },
				"node_modules/@sveltejs/kit": { version: "2.0.0", dev: true },
				"packages/own": { version: "1.0.0" }
			}
		});
		expect(packages).toEqual([
			{ name: "a", version: "1.0.0", dev: false },
			{ name: "@x/y", version: "2.0.0", dev: true },
			{ name: "real", version: "3.0.0", dev: false },
			{ name: "@sveltejs/kit", version: "2.0.0", dev: false }
		]);
		expect(readLock({})).toBeNull();
	});

	it("compares versions as numbers, and finds the nearest fix", () => {
		expect(isBefore("1.9.0", "1.10.0")).toBe(true);
		expect(isBefore("2.0.0", "2.0.0")).toBe(false);
		expect(isBefore("2.0.0-beta.1", "2.0.0")).toBe(true);
		const events = (fixed: string) => ({ events: [{ introduced: "0" }, { fixed }] });
		const vulnerability = {
			id: "x",
			affected: [
				{ package: { ecosystem: "npm", name: "a" }, ranges: [events("5.0.2"), events("4.17.21")] },
				{ package: { ecosystem: "npm", name: "other" }, ranges: [events("4.17.16")] }
			]
		};
		expect(fixedIn(vulnerability, { name: "a", version: "4.17.15", dev: false })).toBe("4.17.21");
		expect(fixedIn(vulnerability, { name: "a", version: "5.0.0", dev: false })).toBe("5.0.2");
		expect(fixedIn(vulnerability, { name: "a", version: "6.0.0", dev: false })).toBeNull();
	});

	it("ranks build tools below what visitors use, unless one was made to do harm", () => {
		const rated = (severity: string) => ({ id: "GHSA-x", database_specific: { severity } });
		expect(levelOf(rated("CRITICAL"), false)).toBe("high");
		expect(levelOf(rated("MODERATE"), false)).toBe("medium");
		expect(levelOf({ id: "GHSA-x" }, false)).toBe("medium");
		expect(levelOf(rated("CRITICAL"), true)).toBe("low");
		expect(levelOf({ id: "MAL-1" }, true)).toBe("high");
	});
});

describe("the parts of a security check", () => {
	const now = at("2027-01-18T19:00");
	it("finds nothing wrong with a well set up site", () => {
		const plain = page({ status: 301, headers: { location: "https://example.com/" } });
		const results = [
			...checkHttps(page(), plain, now),
			...checkHeaders(page()),
			...checkMixed(page()),
			...checkFiles(PATHS.map(() => page({ status: 404 }))),
			...checkEmail(["v=spf1 include:x ~all"], ["v=DMARC1; p=quarantine"], true)
		];
		expect(results.every((r) => r.state === "ok")).toBe(true);
		expect(isClear(results)).toBe(true);
	});

	it("checks the secure connection", () => {
		expect(states(checkHttps(page({ url: "http://example.com/" }), null, now))).toEqual([
			["https", "high"]
		]);
		expect(states(checkHttps(page(), page(), now))).toEqual([["redirect", "medium"]]);
		const soon = page({ certificateExpires: "2027-01-25T00:00:00Z" });
		expect(states(checkHttps(soon, null, now))).toEqual([["certificate", "high"]]);
	});

	it("lists the headers that are missing", () => {
		const [none] = checkHeaders(page({ headers: {} }));
		expect(none).toMatchObject({ level: "medium" });
		const { "referrer-policy": _, ...most } = page().headers;
		expect(checkHeaders(page({ headers: most }))).toMatchObject([
			{ level: "low", detail: "Missing: Referrer-Policy." }
		]);
	});

	it("finds things loaded insecurely, but not ordinary links", () => {
		const with_ = (body: string) => states(checkMixed(page({ body })))[0][1];
		expect(with_(`<img alt="" src="http://x.com/a.png">`)).toBe("medium");
		expect(with_(`<link rel="stylesheet" href="http://x.com/a.css">`)).toBe("medium");
		expect(with_(`<a href="http://x.com">x</a><link rel="canonical" href="http://x.com">`)).toBe(
			"ok"
		);
		expect(with_(`<img src="https://x.com/?u=http://y.com">`)).toBe("ok");
	});

	it("isn't held up by a page made to be slow to read", () => {
		const start = performance.now();
		for (const body of ["<img ".repeat(200_000), "<link ".repeat(160_000), "\n".repeat(20_000)]) {
			checkMixed(page({ body }));
			checkFiles(PATHS.map(() => page({ body: body.slice(0, 20_000) })));
		}
		expect(performance.now() - start).toBeLessThan(3000);
	});

	it("only calls a file exposed if it really is that file, and never repeats what's in it", () => {
		const answer = (path: string, body: string) =>
			checkFiles(PATHS.map((p) => (p === path ? page({ body }) : page({ status: 404 }))));
		const [found] = answer("/.env", "API_KEY=abc123");
		expect(found).toMatchObject({ level: "high" });
		expect(JSON.stringify(found)).not.toContain("abc123");
		expect(states(answer("/.env", "<!doctype html><p>A=1</p>"))).toEqual([["files", "ok"]]);
		expect(states(answer("/.git/HEAD", "ref: refs/heads/main"))).toEqual([["files", "high"]]);
		expect(states(answer("/.DS_Store", "\0\0\0\x01Bud1"))).toEqual([["files", "low"]]);
		expect(states(checkFiles(PATHS.map(() => null)))).toEqual([["files", "unknown"]]);
	});

	it("reads email records", () => {
		const good = "v=DMARC1; p=reject";
		expect(states(checkEmail([], [], true))).toEqual([
			["spf", "medium"],
			["dmarc", "medium"]
		]);
		expect(states(checkEmail([], [], false))).toEqual([
			["spf", "low"],
			["dmarc", "low"]
		]);
		expect(states(checkEmail(["v=spf1 +all"], [good], true))[0]).toEqual(["spf", "high"]);
		expect(states(checkEmail(["v=spf1 -all"], [good], true))[0]).toEqual(["spf", "ok"]);
		expect(states(checkEmail(["v=spf1 -all", "v=spf1 ~all"], [good], true))[0][1]).toBe("medium");
		expect(states(checkEmail(["v=spf1 -all"], ["v=DMARC1; p=none"], true))[1][1]).toBe("low");
	});
});

const CLIENT = "00000000-0000-4000-8000-000000000001";
const SITE = "00000000-0000-4000-8000-000000000002";
let db: PGlite;
let told: Notice[];
let answers: Partial<Tools>;
const database = clientFor(() => db);
const push = async (notice: Notice) => told.push(notice);
const rows = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows;

const VULNERABLE = {
	lockfile: async () => ({ packages: { "node_modules/lodash": { version: "4.17.15" } } }),
	json: async (url: string) =>
		url.endsWith("querybatch")
			? { results: [{ vulns: [{ id: "GHSA-1" }] }] }
			: {
					id: "GHSA-1",
					database_specific: { severity: "HIGH" },
					affected: [
						{
							package: { ecosystem: "npm", name: "lodash" },
							ranges: [{ events: [{ fixed: "4.17.21" }] }]
						}
					]
				}
} as unknown as Partial<Tools>;
const tools = new Proxy({} as Tools, {
	get: (_, what: keyof Tools) => answers[what] ?? (() => Promise.reject(new Error("Not set up")))
});

beforeEach(async () => {
	db = await createDatabase();
	[told, answers] = [[], {}];
	vi.spyOn(console, "error").mockImplementation(() => {});
	await db.query("insert into clients (id, name) values ($1, 'Test Bakery')", [CLIENT]);
	await db.query(
		"insert into contacts (client_id, name, email, is_main) values ($1, 'Sam Smith', 'sam@example.com', true)",
		[CLIENT]
	);
	await db.query(
		`insert into sites (id, client_id, url, repo, send_reports, created_at)
		 values ($1, $2, 'https://example.com', 'me/site', true, '2026-11-01T00:00:00Z')`,
		[SITE, CLIENT]
	);
});

describe("checking whether sites are up", () => {
	const check = (time: string, answer: Page | object) =>
		checkSites(
			database,
			at(time),
			async () => {
				if (!("status" in answer)) throw answer;
				return answer;
			},
			push
		);
	const DOWN = { code: "ENOTFOUND" };

	it("says so after two failures in a row, once, and again when it's back", async () => {
		expect(await check("2027-01-18T19:00", DOWN)).toEqual({ checked: 1, failed: 0 });
		expect(told).toEqual([]);
		await check("2027-01-18T19:15", DOWN);
		await check("2027-01-18T19:30", page({ status: 503 }));
		expect(told).toMatchObject(
			[{ title: "example.com is down", url: `/sites/${SITE}`, body: /domain/ }].map((n) => ({
				...n,
				body: expect.stringMatching(n.body)
			}))
		);
		await check("2027-01-18T20:00", page());
		await check("2027-01-18T20:15", page());
		expect(told).toHaveLength(2);
		expect(told[1]).toMatchObject({
			title: "example.com is back up",
			body: "It was down for about 1 hour."
		});
		expect(await rows("select started_at, ended_at from outages")).toEqual([
			{ started_at: at("2027-01-18T19:00"), ended_at: at("2027-01-18T20:00") }
		]);
		expect(await rows("select checks, failures from site_days")).toEqual([
			{ checks: 5, failures: 3 }
		]);
		expect(await rows("select fails, down_since, problem from sites")).toEqual([
			{ fails: 0, down_since: null, problem: "" }
		]);
	});

	it("stays quiet about a single slow moment", async () => {
		for (const [time, answer] of [
			["2027-01-18T19:00", { name: "TimeoutError" }],
			["2027-01-18T19:15", page()],
			["2027-01-18T19:30", { name: "TimeoutError" }]
		] as const)
			await check(time, answer);
		expect(told).toEqual([]);
		expect(await rows("select * from outages")).toEqual([]);
	});

	it("warns once about a certificate that hasn't renewed", async () => {
		const old = page({ certificateExpires: "2027-01-30T00:00:00.000Z" });
		await check("2027-01-18T19:00", old);
		await check("2027-01-18T19:15", old);
		expect(told).toMatchObject([{ title: "example.com's certificate hasn't renewed" }]);
	});

	it("leaves paused sites alone", async () => {
		await db.exec("update sites set active = false");
		expect(await check("2027-01-18T19:00", DOWN)).toEqual({ checked: 0, failed: 0 });
	});
});

describe("the hourly look after sites", () => {
	const care = (time: string) => careForSites(database, at(time), tools, push);

	it("tells him about a new serious vulnerability once, a day apart at least", async () => {
		answers = VULNERABLE;
		await care("2027-01-16T19:00"); // A Saturday, so nothing else is asked
		await care("2027-01-16T20:00");
		await care("2027-01-17T20:00");
		expect(told).toMatchObject([
			{ title: "example.com needs an update", body: expect.stringContaining("found in lodash.") }
		]);
		expect(await rows("select known_vulnerabilities from sites")).toEqual([
			{ known_vulnerabilities: ["lodash:GHSA-1"] }
		]);
	});

	it("keeps what it knew when a check fails", async () => {
		await db.exec("update sites set known_vulnerabilities = '{lodash:GHSA-1}'");
		expect(await care("2027-01-16T19:00")).toEqual({ reports: 0, failed: 0 });
		answers = VULNERABLE;
		await care("2027-01-17T20:00");
		expect(told).toEqual([]);
	});

	it("measures speed once a month, trying again the next day if it fails", async () => {
		const speed = vi.fn().mockRejectedValueOnce(new Error("Busy")).mockResolvedValue(92);
		answers = { speed };
		await care("2027-01-02T19:00");
		await care("2027-01-02T20:00");
		expect(speed).toHaveBeenCalledTimes(1);
		await care("2027-01-03T19:00");
		await care("2027-01-04T01:00");
		await care("2027-01-10T19:00");
		expect(speed).toHaveBeenCalledTimes(2);
		expect(await rows("select score, month::text from site_speeds")).toEqual([
			{ score: 92, month: "2027-01-01" }
		]);
	});

	it("asks for a security check when one is due, and not again once it's done", async () => {
		await db.exec("update sites set send_reports = false");
		await care("2027-01-18T19:00");
		await care("2027-01-18T20:00");
		expect(told).toMatchObject([{ title: "Time for a security check", url: "/sites" }]);
		await db.query(
			"insert into security_checks (site_id, results, created_at) values ($1, '[]', '2027-01-18T21:00:00Z')",
			[SITE]
		);
		await care("2027-04-05T19:00");
		expect(told).toHaveLength(1);
		await care("2027-04-20T19:00");
		expect(told).toHaveLength(2);
	});
});

describe("a whole security check", () => {
	it("saves every result, and what couldn't be checked", async () => {
		answers = {
			...VULNERABLE,
			page: async (url) => {
				if (url === "https://example.com") return page();
				if (url.startsWith("http:"))
					return page({ status: 301, headers: { location: "https://example.com/" } });
				return page({ status: 404 });
			}
		};
		expect(await checkSecurity(database, SITE, at("2027-01-18T19:00"), tools)).toBeNull();
		const [{ results }] = await rows<{ results: { id: string; state: string }[] }>(
			"select results from security_checks"
		);
		expect(states(results)).toEqual([
			["package:lodash@4.17.15", "high"],
			["https", "ok"],
			["headers", "ok"],
			["mixed", "ok"],
			["files", "ok"],
			["email", "unknown"]
		]);
		expect(JSON.stringify(results)).toContain("Update it to 4.17.21 or later");
		// He's just seen it, so the daily look says nothing
		await careForSites(database, at("2027-01-23T19:00"), tools, push);
		expect(told).toEqual([]);
	});

	it("never calls a site clear when it couldn't be reached", async () => {
		const { results } = await runSecurityCheck(
			tools,
			{ url: "https://example.com", repo: "" },
			at("2027-01-18T19:00")
		);
		expect(results.every((r) => r.state === "unknown")).toBe(true);
		expect(isClear(results)).toBe(false);
	});

	it("doesn't take an answer that leaves packages out", async () => {
		answers = { ...VULNERABLE, json: (async () => ({ results: [] })) as Tools["json"] };
		await expect(findVulnerable(tools, "me/site")).rejects.toThrow();
	});
});

describe("monthly reports", () => {
	const MORNING = "2027-01-04T19:00";
	const secret = "secret";
	const sent: { to: string; email: OutgoingEmail }[] = [];
	const sending = {
		origin: "https://admin.example",
		secret,
		send: async (to: string, email: OutgoingEmail) => {
			sent.push({ to, email });
			return null;
		}
	};
	const care = (time = MORNING) => careForSites(database, at(time), tools, push);
	const message = async () => {
		const [row] = await rows<{ id: string; body: string; subject: string; report_id: string }>(
			"select id, body, subject, report_id from messages"
		);
		return row;
	};

	beforeEach(async () => {
		sent.length = 0;
		await db.query(
			`insert into site_days (site_id, day, checks, failures)
			 select $1, d, 96, case when d = '2026-12-05' then 3 else 0 end
			 from generate_series('2026-11-20'::date, '2027-01-03', '1 day') d`,
			[SITE]
		);
		await db.query(
			"insert into outages (site_id, started_at, ended_at) values ($1, '2026-12-05T10:00Z', '2026-12-05T10:45Z')",
			[SITE]
		);
		await db.query("insert into site_speeds values ($1, '2026-12-01', 92)", [SITE]);
		await db.query(
			"insert into security_checks (site_id, results, created_at) values ($1, '[]', '2026-12-10T19:00Z')",
			[SITE]
		);
	});

	it("knows which month was last", () => {
		expect(lastMonth(at("2027-01-01T07:30"))).toEqual({ from: "2026-12-01", to: "2027-01-01" });
		// Still December in Vancouver
		expect(lastMonth(at("2027-01-01T06:30"))).toEqual({ from: "2026-11-01", to: "2026-12-01" });
		expect(lastMonth(at("2027-04-05T19:00"))).toEqual({ from: "2027-03-01", to: "2027-04-01" });
	});

	it("writes one for him to check, once", async () => {
		expect(await care()).toEqual({ reports: 1, failed: 0 });
		expect(await care("2027-01-05T19:00")).toEqual({ reports: 0, failed: 0 });
		const { subject, body, id } = await message();
		expect(subject).toBe("The Test Bakery website in December");
		expect(body).toBe(
			"Hi Sam, here's how the Test Bakery website did in December. It was up 99.89% of the time. Google scored its speed on phones 92 out of 100. I also did a routine security check, and it found nothing serious. If there's anything you'd like changed, just reply."
		);
		expect(told).toMatchObject([
			{ title: "Send Test Bakery their monthly report?", url: `/messages/${id}` }
		]);
		// The check-in job doesn't take it back or send it
		expect(
			await messageCheck(database, at("2027-01-05T19:00"), { ...sending, notify: push })
		).toEqual({ suggested: 0, sent: 0, failed: 0 });
		expect(await message()).toBeTruthy();
	});

	it("sends it with a link that opens only that report", async () => {
		await care();
		const { id, report_id } = await message();
		const loaded = await loadMessage(database, id);
		if (!loaded || "problem" in loaded) throw new Error("Not loaded");
		expect(await finishMessage(database, loaded, at(MORNING), sending)).toBeNull();
		const [{ email }] = sent;
		const token = createReportToken(report_id, secret);
		expect(email.url).toBe(`https://admin.example/report/${token}`);
		expect(emailText(email)).toContain("Pixel Mountain looks after your website");
		expect(emailHtml(email)).not.toContain("undefined");

		expect(await openReport(database, token, secret)).toEqual({
			month: "2026-12-01",
			content: {
				domain: "example.com",
				uptime: 99.89,
				checks: 2976,
				outages: { count: 1, ms: 45 * 60_000 },
				speed: 92,
				secure_on: "2026-12-10"
			}
		});
		for (const wrong of ["", "x", `${token}x`, createStopToken(report_id, secret)])
			expect(await openReport(database, wrong, secret)).toBe("missing");
		await db.exec("delete from sites");
		expect(await openReport(database, token, secret)).toBe("missing");
	});

	it("never tells a client what's wrong with their site", async () => {
		await db.query("update security_checks set results = $1", [
			JSON.stringify([
				{ id: "spf", label: "SPF", state: "problem", level: "medium", detail: "Secret weakness" }
			])
		]);
		await care();
		expect((await message()).body).not.toMatch(/security/);
		const [{ content }] = await rows<{ content: object }>("select content from reports");
		expect(content).toMatchObject({ secure_on: null });
		expect(JSON.stringify(content)).not.toContain("weakness");
	});

	it("skips anyone it shouldn't go to, and months with little to say", async () => {
		const none = { reports: 0, failed: 0 };
		expect(await care("2027-01-20T19:00")).toEqual(none);
		expect(await care("2027-01-03T19:00")).toEqual(none); // Sunday
		await db.exec("update contacts set unsubscribed = '{updates}'");
		expect(await care()).toEqual(none);
		await db.exec("update contacts set unsubscribed = '{}'");
		await db.exec("update clients set reminders_paused_until = '2027-02-01'");
		expect(await care()).toEqual(none);
		await db.exec("update clients set reminders_paused_until = null");
		await db.exec("update sites set send_reports = false");
		expect(await care()).toEqual(none);
		await db.exec("update sites set send_reports = true");
		await db.exec("delete from site_days where day < '2026-12-25'");
		expect(await care()).toEqual(none);
	});

	it("uses the address for a client with several sites", async () => {
		await db.query(
			"insert into sites (client_id, url, send_reports) values ($1, 'https://b.com', true)",
			[CLIENT]
		);
		await care();
		expect((await message()).subject).toBe("Example.com in December");
	});
});

it("describes numbers plainly, and never rounds up to 100", () => {
	expect(uptime([])).toBeNull();
	expect(uptime([{ checks: 100_000, failures: 1 }])).toBe(99.99);
	expect(uptime([{ checks: 96, failures: 0 }])).toBe(100);
	expect(describeLength(60_000)).toBe("1 minute");
	expect(describeLength(90 * 60_000)).toBe("2 hours");
	expect(describeLength(3 * 86_400_000)).toBe("3 days");
	expect(
		describeReport({
			domain: "a.ca",
			uptime: 100,
			checks: 1,
			outages: { count: 0, ms: 0 },
			speed: null,
			secure_on: null
		})
	).toBe("It was up every time I checked.");
});
