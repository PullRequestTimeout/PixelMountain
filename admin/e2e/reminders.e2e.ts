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

const preview = (page: Page) => page.frameLocator('iframe[title="The email"]').locator("body");

type Email = {
	to: string[];
	from: string;
	subject: string;
	text: string;
	headers: Record<string, string>;
};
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
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Email").fill(address);
	await page.getByLabel("Phone").fill("250 555 0100");
	await page.getByRole("button", { name: "Next", exact: true }).click();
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
	await expect(preview(page)).toContainText(
		`I need some details from you for the ${business} website.`
	);
	// As tall as the email, so nothing is cut off
	await expect
		.poll(() =>
			page
				.locator("iframe")
				.evaluate((f: HTMLIFrameElement) => f.clientHeight - f.contentDocument!.body.offsetHeight)
		)
		.toBe(0);
	await check(page);
	expect(await emailsTo(page, address)).toEqual([]);
	// In his own words
	await forms.getByLabel("Subject").fill("");
	await button(page, "Send email").click();
	expect(await emailsTo(page, address)).toEqual([]);
	await forms.getByLabel("Subject").fill("Your new site, Sam");
	await forms.getByLabel("Message").fill("Hi Sam, great to meet you.\nHere's what I need.");
	await forms.getByLabel("Message").blur();
	await expect(preview(page)).toContainText("great to meet you.");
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
	expect(first.subject).toBe("Your new site, Sam");
	expect(first.text).toMatch(/^Hi Sam, great to meet you\.\r?\nHere's what I need\./);
	expect(first.text).toMatch(/See the questions: http:\/\/localhost:5181\/f\/[\w-]{32}\n/);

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
	await expect(preview(page)).toContainText(
		`I still need 8 things from you for the ${business} website.`
	);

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
	// The made-up device can't get it, but it's listed straight away, without leaving the page
	await button(page, "Send a test").click();
	await page.getByRole("button", { name: /^Notifications, \d+ new$/ }).click();
	await expect(
		page.locator("#notification-list").getByText("Notifications are working").first()
	).toBeVisible();
	await page.keyboard.press("Escape");
	await button(page, "Turn off").click();
	await expect(button(page, "Turn on notifications")).toBeVisible();
});

test("a client can choose which emails to stop", async ({ page, browser, request }) => {
	const { business, address, form, age, project } = await emailed(page);
	const [email] = await emailsTo(page, address);
	const link = email.text.match(/Unsubscribe: (\S+)/)![1];
	const token = link.split("/").pop();
	expect(email.headers["List-Unsubscribe"]).toContain(`functions/unsubscribe?token=${token}>`);

	// Signed out, as they'd be
	const visitor = await (await browser.newContext()).newPage();
	await visitor.goto(link, { waitUntil: "networkidle" });
	await heading(visitor, "Which emails would you like to stop?");
	await expect(visitor.locator("body")).not.toContainText(/Sam|Bakery/);
	await check(visitor);
	const box = (name: RegExp) => visitor.getByRole("checkbox", { name });
	for (const name of [/^Reminders/, /^New questions/, /^All emails/])
		await expect(box(name)).not.toBeChecked();

	await box(/^Reminders/).check();
	await button(visitor, "Save").click();
	await expect(visitor.getByRole("status")).toHaveText(
		"Saved. You won't get reminders. You'll still get new questions, updates and follow-ups."
	);
	await page.goto(project, { waitUntil: "networkidle" });
	const forms = section(page, "Client forms");
	await expect(forms).toContainText("Sam Example has unsubscribed from reminders.");
	await expect(button(page, "Email it again")).toBeVisible();
	await expect(section(page, "Timeline")).toContainText("Sam Example unsubscribed from reminders");
	await age(5);
	await page.goto(`/reminders/${form}`, { waitUntil: "networkidle" });
	await heading(page, "Sam Example hasn't answered");
	await expect(page.getByText("They've unsubscribed from reminders")).toBeVisible();
	await expect(page.getByRole("link", { name: "Text them" })).toBeVisible();
	await check(page);
	await page.goto("/", { waitUntil: "networkidle" });
	await expect(section(page, "Are you still waiting?")).toContainText("reminders are off");

	// Coming back shows what's off
	await visitor.reload({ waitUntil: "networkidle" });
	await expect(box(/^Reminders/)).toBeChecked();
	await box(/^All emails/).check();
	await expect(box(/^New questions/)).toBeDisabled();
	await check(visitor);
	await button(visitor, "Save").click();
	await expect(visitor.getByRole("status")).toContainText("You won't get any more");
	await page.goto(project, { waitUntil: "networkidle" });
	await expect(forms).toContainText("so this can't be emailed");
	await expect(button(page, "Email it again")).toHaveCount(0);
	await expect(button(page, "Copy link")).toBeVisible();
	await check(page);
	await page
		.getByRole("link", { name: new RegExp(business) })
		.first()
		.click();
	await heading(page, business);
	await expect(section(page, "Contacts")).toContainText("Unsubscribed from all emails");
	await check(page);

	await box(/^All emails/).uncheck();
	await button(visitor, "Save").click();
	await expect(visitor.getByRole("status")).toContainText("You'll get all of Jacob's emails.");

	// A mail app's own button, once the Netlify function has passed it on
	expect((await request.post("/api/unsubscribe", { data: { token } })).status()).toBe(204);
	await visitor.reload({ waitUntil: "networkidle" });
	await expect(box(/^All emails/)).toBeChecked();
	expect((await request.post("/api/unsubscribe", { data: { token: "x" } })).status()).toBe(404);
	expect((await visitor.goto("/unsubscribe/wrong"))!.status()).toBe(404);
	await heading(visitor, "This link isn't working");
	expect(await emailsTo(page, address)).toHaveLength(1);
});
