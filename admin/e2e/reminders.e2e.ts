import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { inBusinessHours } from "../src/lib/server/reminders.ts";

const FAKE = "http://localhost:5199";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
// Exact, because "Still waiting on Sam?" has "Waiting on Sam" in it
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();

async function check(page: Page) {
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

type Email = { to: string[]; from: string; subject: string; text: string };
const emailsTo = async (page: Page, address: string) =>
	((await (await page.request.get(`${FAKE}/emails`)).json()) as Email[]).filter((e) =>
		e.to.includes(address)
	);

// Emails a new client the first form, and ends on their project
async function emailed(page: Page) {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await button(page, "Continue").click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");

	const id = randomUUID().slice(0, 8);
	const [business, address] = [`Remind Bakery ${id}`, `sam-${id}@example.com`];
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	await page.getByLabel("Business name").fill(business);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByLabel("Email").fill(address);
	await page.getByLabel("Phone").fill("250 555 0100");
	await page.getByLabel("Package").selectOption("Essential");
	await button(page, "Add client").click();
	await heading(page, business);
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await heading(page, "Website");
	await page.waitForLoadState("networkidle");
	await button(page, "Make a form link").click();
	await button(page, "Email it").click();
	const forms = section(page, "Client forms");
	await expect(forms).toContainText(`To ${address}`);
	await expect(forms).toContainText("Hi Sam, I have 8 quick questions about your website.");
	await check(page);
	expect(await emailsTo(page, address)).toEqual([]);
	await button(page, "Send email").click();
	await expect(button(page, "Email it again")).toBeVisible();
	await expect(forms).toContainText("Reminders are on. You'll be asked before each one.");
	const form = await forms.locator('input[name="form"]').first().inputValue();
	const age = (days: number) => page.request.post(`${FAKE}/test/age`, { data: { form, days } });
	return { business, address, form, age, project: page.url() };
}

test("a form can be emailed, and its reminder waits for a yes", async ({ page }) => {
	const { business, address, form, age, project } = await emailed(page);
	const [first] = await emailsTo(page, address);
	expect(first.from).toBe("Jacob at Pixel Mountain <hello@pixelmountain.ca>");
	expect(first.subject).toBe("8 quick questions about your website");
	expect(first.text).toMatch(/Answer now: http:\/\/localhost:5181\/f\/[\w-]{32}\n/);

	await page.goto("/", { waitUntil: "networkidle" });
	await expect(page.getByRole("link", { name: `Sam Example, ${business}` })).toHaveCount(0);
	await page.goto(`/reminders/${form}`, { waitUntil: "networkidle" });
	await heading(page, "Waiting on Sam Example");
	await expect(button(page, "Yes, send it")).toHaveCount(0);

	await age(4);
	await page.goto("/", { waitUntil: "networkidle" });
	await check(page);
	await section(page, "Are you still waiting?")
		.getByRole("link", { name: `Sam Example, ${business}` })
		.click();
	await heading(page, "Still waiting on Sam Example?");
	await check(page);
	// One came in some other way
	await expect(section(page, "Still to come").getByRole("listitem")).toHaveCount(8);
	await section(page, "Still to come")
		.getByRole("listitem")
		.filter({ hasText: "Logo" })
		.getByRole("button")
		.click();
	await expect(section(page, "Still to come").getByRole("listitem")).toHaveCount(7);
	await expect(page.getByText("I still have 8 quick questions for you.")).toBeVisible();

	// Put off, then due again
	await button(page, "Ask me again later").click();
	await heading(page, "Waiting on Sam Example");
	await age(4);
	await page.reload({ waitUntil: "networkidle" });
	await heading(page, "Still waiting on Sam Example?");
	expect(await emailsTo(page, address)).toHaveLength(1);

	const open = inBusinessHours(new Date());
	await button(page, "Yes, send it").click();
	if (open) {
		await heading(page, "Waiting on Sam Example");
		expect(await emailsTo(page, address)).toHaveLength(2);
		await page.goto(project, { waitUntil: "networkidle" });
		await expect(section(page, "Timeline")).toContainText("Reminder emailed to Sam Example");
	} else {
		await heading(page, "Reminder for Sam Example");
		expect(await emailsTo(page, address)).toHaveLength(1);
		await check(page);
		await button(page, "Don't send it").click();
		await heading(page, "Still waiting on Sam Example?");
	}
	await page.goto(`/reminders/${form}`, { waitUntil: "networkidle" });
	await page.goto(project, { waitUntil: "networkidle" });
	await button(page, "Stop reminders").click();
	// The button reads "Saving…" first, so its going isn't enough
	await expect(page.getByText("Reminders stopped")).toBeVisible();
	await expect(button(page, "Stop reminders")).toHaveCount(0);
	await page.goto(`/reminders/${form}`, { waitUntil: "networkidle" });
	await heading(page, "Nothing to send");
});

test("reminders can be paused for a client", async ({ page }) => {
	const { form, age } = await emailed(page);
	await age(4);
	await page.getByRole("link", { name: /^Remind Bakery/ }).click();
	await page.waitForLoadState("networkidle");
	await button(page, "Pause reminders").click();
	await page.getByRole("button", { name: /Pause until/ }).click();
	await page.getByRole("button", { name: "Next month" }).click();
	await page.locator('[data-calendar-day][data-value$="-15"]:not([data-outside-month])').click();
	await section(page, "Reminders").getByRole("button", { name: "Save" }).click();
	await expect(section(page, "Reminders")).toContainText(/Paused until \w+ 15, \d{4}\./);
	await check(page);
	await page.goto(`/reminders/${form}`, { waitUntil: "networkidle" });
	await heading(page, "Waiting on Sam Example");
});

test("the hourly check needs its secret", async ({ page, request }) => {
	const run = (authorization: string) =>
		request.post("/api/jobs", { data: {}, headers: { authorization } });
	expect((await run("Bearer wrong")).status()).toBe(404);
	expect((await run("")).status()).toBe(404);
	const ok = await run("Bearer test-job");
	expect(ok.status()).toBe(200);
	expect(await ok.json()).toMatchObject({ sent: 0 });
	// Signed out, so it's sent to sign in instead
	const device = await request.post("/api/push", { data: { do: "test" }, maxRedirects: 0 });
	expect(device.status()).toBe(303);
	await page.goto("/preview/form");
	await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
});

test("notifications can be turned on and off for a device", async ({ page, context }) => {
	await context.grantPermissions(["notifications"]);
	// Test browsers have no push service, so only that part is made up
	await page.addInitScript(() => {
		let subscription: object | null = null;
		const made = {
			endpoint: `https://push.example.com/${Math.random()}`,
			toJSON: () => ({ endpoint: made.endpoint, keys: { p256dh: "a", auth: "b" } }),
			unsubscribe: async () => ((subscription = null), true)
		};
		Object.assign(PushManager.prototype, {
			getSubscription: async () => subscription,
			subscribe: async () => (subscription = made)
		});
		Object.defineProperty(Notification, "permission", { get: () => "default" });
		Notification.requestPermission = async () => "granted";
	});
	await emailed(page);
	await page.goto("/", { waitUntil: "networkidle" });
	await button(page, "Turn on notifications").click();
	await expect(button(page, "Send a test")).toBeVisible();
	await check(page);
	await button(page, "Turn off").click();
	await expect(button(page, "Turn on notifications")).toBeVisible();
});
