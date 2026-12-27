import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
	addClient,
	button,
	check,
	emailsTo,
	FAKE,
	heading,
	open,
	preview,
	section,
	signIn,
	sql
} from "./helpers.ts";

const answer = (page: Page, answers: object) =>
	page.request.post(`${FAKE}/test/answers`, { data: answers });
const job = (page: Page, name: string) =>
	page.request.post("/api/jobs", {
		headers: { authorization: "Bearer test-job" },
		data: { do: name }
	});
const home = (headers = {}) => ({
	status: 200,
	headers,
	body: "<!doctype html><title>Hi</title>",
	certificateExpires: "2036-01-01T00:00:00Z"
});

test("a site goes from added, to checked, to down and back", async ({ page }) => {
	await signIn(page);
	const { business } = await addClient(page, "managed");
	const domain = `site-${randomUUID().slice(0, 8)}.example.com`;
	const url = `https://${domain}`;
	await open(page, "/sites/new");
	await check(page);
	await page.getByLabel("Address").fill("nonsense");
	await page.getByLabel("Client", { exact: true }).selectOption(business);
	await button(page, "Next").click();
	await page.getByLabel("GitHub repository").fill(`https://github.com/test/${domain}`);
	await check(page);
	await button(page, "Add site").click();
	await expect(page.getByRole("alert")).toContainText("Try example.com");
	await button(page, "Previous").click();
	await page.getByLabel("Address").fill(`${domain}/about`);
	await button(page, "Next").click();
	await button(page, "Add site").click();
	await heading(page, domain);
	await open(page, new URL(page.url()).pathname);
	const path = new URL(page.url()).pathname;
	await expect(page.getByText("First check in a few minutes")).toBeVisible();
	await check(page);

	// Up, with a few things to fix
	await answer(page, {
		[`page ${url}`]: { url, ...home() },
		[`page http://${domain}/`]: { url, ...home(), status: 301, headers: { location: `${url}/` } },
		[`page ${url}/.env`]: { url, ...home(), body: "API_KEY=do-not-show" },
		[`mail ${domain}`]: { spf: ["v=spf1 -all"], dmarc: [], used: true },
		[`lockfile test/${domain}`]: { packages: {} }
	});
	expect((await job(page, "sites")).ok()).toBe(true);
	await open(page, path);
	await expect(page.getByText("Up", { exact: true })).toBeVisible();
	await expect(page.getByText("100%")).toBeVisible();
	await button(page, "Run it").click();
	const security = section(page, "Security check");
	await expect(security).toContainText("Anyone can open /.env.");
	await expect(security).toContainText("There's no DMARC record");
	await expect(security).toContainText("Strict-Transport-Security");
	await expect(page.locator("body")).not.toContainText("do-not-show");
	await check(page);
	const mine = section(page, "Check these yourself");
	await mine.getByLabel("Old accounts have been removed").check();
	await mine.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("Saved", { exact: true })).toBeVisible();
	await open(page, path);
	await expect(mine.getByLabel("Old accounts have been removed")).toBeChecked();

	// The same, ranked on the list
	await open(page, "/sites");
	await expect(
		section(page, "Fix now").getByRole("listitem").filter({ hasText: domain })
	).toContainText("/.env");
	await check(page);

	// Down after two failed checks
	await answer(page, { [`page ${url}`]: { url, ...home(), status: 503 } });
	await job(page, "sites");
	await job(page, "sites");
	await open(page, "/");
	const row = section(page, "Websites").getByRole("listitem").filter({ hasText: domain });
	await expect(row).toContainText("Down");
	await check(page);
	await row.getByRole("link").click();
	await heading(page, domain);
	await expect(page.getByText("It answered with an error (503), since")).toBeVisible();
	await expect(section(page, "Outages")).toContainText("Still down");
	await answer(page, { [`page ${url}`]: { url, ...home() } });
	await job(page, "sites");
	await open(page, path);
	await expect(section(page, "Outages")).toContainText("minute");

	await button(page, "Pause checks").click();
	await expect(page.getByText("Not being checked")).toBeVisible();
	await button(page, "Remove site").click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Remove site" }).click();
	await heading(page, "Sites");
	await expect(page.getByText(domain)).toHaveCount(0);
});

test("a monthly report is checked, sent, and opened by the client", async ({ page, browser }) => {
	await signIn(page);
	const { client, contact, address, business } = await addClient(page, "managed");
	const domain = `report-${randomUUID().slice(0, 8)}.example.com`;
	const content = {
		domain,
		uptime: 99.98,
		checks: 2976,
		outages: { count: 1, ms: 15 * 60_000 },
		speed: 92,
		secure_on: "2026-11-10"
	};
	const [row] = await sql<{ message: string; report: string }>(
		page,
		`with s as (insert into sites (client_id, url, active) values ($1, $2, false) returning id),
			r as (insert into reports (site_id, month, content) select id, '2026-11-01', $3::jsonb from s returning id),
			m as (insert into messages (kind, key, client_id, contact_id, report_id, subject, body)
				select 'report', 'report:' || id, $1, $4, id, 'Your website in November', 'Hi Sam, all good.' from r returning id)
		 select m.id as message, r.id as report from m, r`,
		[client, `https://${domain}`, JSON.stringify(content), contact]
	);
	await open(page, `/messages/${row.message}`);
	await heading(page, `Send ${business} their monthly report?`);
	await expect(preview(page)).toContainText("See the report");
	await expect(preview(page)).toContainText("looks after your website");
	await check(page);
	const link = await page
		.getByRole("link", { name: "See the report they'll open" })
		.getAttribute("href");
	await button(page, "Send email").click();
	// Outside business hours it waits instead
	await expect(page.getByText(/^(Sent |It goes out after 9)/)).toBeVisible();
	if (await page.getByText(/^Sent /).isVisible())
		expect((await emailsTo(page, address))[0].text).toContain(link!);

	const visitor = await (await browser.newContext()).newPage();
	await open(visitor, new URL(link!).pathname);
	await heading(visitor, `${domain} in November 2026`);
	await expect(visitor.getByText("92 out of 100")).toBeVisible();
	await expect(visitor.getByText("It isn't a penetration test")).toBeVisible();
	await check(visitor);
	await open(visitor, `/report/${row.report}.wrong`);
	await heading(visitor, "This link isn't working");
	await visitor.context().close();
});
