// Shared by the newer browser tests
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export const FAKE = "http://localhost:5199";
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const section = (page: Page, name: string) =>
	page.getByRole("region", { name, exact: true });
export const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
export const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });
export const preview = (page: Page) =>
	page.frameLocator('iframe[title="The email"]').locator("body");

// Nothing axe finds wrong, and nothing wider than the screen
export async function check(page: Page) {
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

export async function signIn(page: Page) {
	await open(page, "/sign-in");
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await button(page, "Continue").click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");
}

export async function sql<T = Record<string, string>>(
	page: Page,
	text: string,
	values: unknown[] = []
): Promise<T[]> {
	const reply = await page.request.post(`${FAKE}/test/sql`, { data: { sql: text, values } });
	expect(reply.ok()).toBe(true);
	return reply.json();
}

type Email = { to: string[]; subject: string; text: string };
export const emailsTo = async (page: Page, address: string) =>
	((await (await page.request.get(`${FAKE}/emails`)).json()) as Email[]).filter((e) =>
		e.to.includes(address)
	);

// A client with a project being built, straight into the database
export async function addClient(page: Page, stage = "building") {
	const id = randomUUID().slice(0, 8);
	const [business, address] = [`Test Bakery ${id}`, `sam-${id}@example.com`];
	const [row] = await sql<{ client: string; project: string; contact: string }>(
		page,
		`with c as (insert into clients (name) values ($1) returning id),
			p as (insert into projects (client_id, name, package, stage) select id, 'Website', 'pro', $3::project_stage from c returning id),
			k as (insert into contacts (client_id, name, email, phone, is_main) select id, 'Sam Example', $2, '+1 (250) 555 - 0100', true from c returning id)
		 select c.id as client, p.id as project, k.id as contact from c, p, k`,
		[business, address, stage]
	);
	return { business, address, ...row };
}
