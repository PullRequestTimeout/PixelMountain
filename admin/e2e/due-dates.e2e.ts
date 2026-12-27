import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
// Days from now, by the date in BC
const day = (days: number) =>
	new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Vancouver",
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	}).format(Date.now() + days * 86_400_000);

const trigger = (page: Page, item: string) =>
	page.getByRole("button", { name: `Due date for ${item}` });
// "2027-01-04" as the button shows it
const shown = (date: string) =>
	new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(
		new Date(date)
	);

async function choose(page: Page, date: string) {
	const picker = page.getByRole("dialog");
	await picker.getByLabel("Year").selectOption(date.slice(0, 4));
	await picker
		.getByLabel("Month", { exact: true })
		.selectOption({ index: Number(date.slice(5, 7)) - 1 });
	const cell = picker.locator(
		`[data-calendar-day][data-value="${date}"]:not([data-outside-month])`
	);
	await cell.click();
	await expect(picker).toBeHidden();
}

test("due dates are saved, and Today shows what's coming up", async ({ page }) => {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await button(page, "Continue").click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");
	const business = `Due Bakery ${randomUUID().slice(0, 8)}`;
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	await page.getByLabel("Business name").fill(business);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Package").selectOption("Pro");
	await page.getByLabel("Stage").selectOption("Management");
	await button(page, "Add client").click();
	await heading(page, business);
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await heading(page, "Website");
	await page.waitForLoadState("networkidle");
	const url = page.url();

	// One dated as it's added, one dated afterwards
	await page.getByText("Add something").click();
	const add = async (label: string, due = "") => {
		await page.locator("#label").fill(label);
		await page.locator("#waiting").selectOption("me");
		if (due) {
			await page.locator("#due").click();
			await choose(page, due);
		}
		await button(page, "Add").click();
		await expect(page.getByLabel(`Status of ${label}`)).toBeVisible();
	};
	await add("Swap the photos", day(2));
	await expect(page.locator("#due")).toHaveText("Choose a date");
	await add("Fix the footer");
	await expect(trigger(page, "Swap the photos")).toContainText(shown(day(2)));
	const footer = trigger(page, "Fix the footer");
	await expect(footer).toHaveText("Add due date");
	await footer.click();
	// Opens on today, and works from the keyboard
	await expect(
		page.locator(`[data-calendar-day][data-value="${day(0)}"]:not([data-outside-month])`)
	).toBeFocused();
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	await page.keyboard.press("ArrowLeft");
	const saved = page.waitForResponse((r) => r.url().includes("?/item"));
	await page.keyboard.press("Enter");
	await saved;
	await expect(footer).toBeFocused();
	await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();
	// Changing something else keeps the date
	const kept = page.waitForResponse((r) => !!r.request().postData()?.includes("stand_in"));
	await page.getByLabel("Status of Fix the footer").selectOption("stand_in");
	await kept;
	await page.reload({ waitUntil: "networkidle" });
	await expect(footer).toContainText(`Due`);
	await expect(footer).toContainText(shown(day(-1)));
	await expect(page.getByLabel("Status of Fix the footer")).toHaveValue("stand_in");
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

	await page.goto("/", { waitUntil: "networkidle" });
	const due = section(page, "Due this week").getByRole("listitem").filter({ hasText: business });
	await expect(due).toHaveCount(2);
	await expect(due.first()).toContainText("Fix the footer");
	await expect(due.first()).toContainText("Overdue by 1 day");
	await expect(due.last()).toContainText("Due in 2 days");
	const mine = section(page, "Waiting on me").getByRole("listitem").filter({ hasText: business });
	await expect(mine).toContainText("Swap the photos");
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);

	// Removing a date, and finishing the other
	await page.goto(url, { waitUntil: "networkidle" });
	await footer.evaluate((el) => el.scrollIntoView({ block: "center" }));
	const scrolled = await page.evaluate(() => scrollY);
	expect(scrolled).toBeGreaterThan(0);
	await footer.click();
	// All of it is on screen, and the page hasn't moved
	const last = button(page, "Remove date");
	await expect(last).toBeInViewport({ ratio: 1 });
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 1 });
	expect(await page.evaluate(() => scrollY)).toBe(scrolled);
	const removed = page.waitForResponse((r) => r.url().includes("?/item"));
	await button(page, "Remove date").click();
	await removed;
	await expect(footer).toHaveText("Add due date");
	await footer.click();
	const tomorrow = page.waitForResponse((r) => r.url().includes("?/item"));
	await button(page, "Tomorrow").click();
	await tomorrow;
	await expect(footer).toContainText(shown(day(1)));
	await page.getByLabel("Status of Swap the photos").selectOption("done");
	await expect(trigger(page, "Swap the photos")).toBeHidden();
	await page.goto("/", { waitUntil: "networkidle" });
	await expect(due).toHaveCount(1);
	await expect(due).toContainText("Due tomorrow");
	await expect(mine).toContainText("Fix the footer");
});
