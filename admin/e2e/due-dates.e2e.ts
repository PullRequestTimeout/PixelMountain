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
		await page.locator("#due").fill(due);
		await button(page, "Add").click();
		await expect(page.getByLabel(`Status of ${label}`)).toBeVisible();
	};
	await add("Swap the photos", day(2));
	await expect(page.locator("#due")).toHaveValue("");
	await add("Fix the footer");
	await expect(page.getByLabel("Due date for Swap the photos")).toHaveValue(day(2));
	await button(page, "Add due date for Fix the footer").click();
	const footer = page.getByLabel("Due date for Fix the footer");
	await expect(footer).toBeFocused();
	// Saves by itself once they stop typing
	const saved = page.waitForResponse((r) => r.url().includes("?/item"));
	await footer.fill(day(-1));
	await saved;
	await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();
	// Changing something else keeps the date
	const kept = page.waitForResponse((r) => !!r.request().postData()?.includes("stand_in"));
	await page.getByLabel("Status of Fix the footer").selectOption("stand_in");
	await kept;
	await page.reload({ waitUntil: "networkidle" });
	await expect(footer).toHaveValue(day(-1));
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
	await footer.fill("");
	await footer.blur();
	await expect(button(page, "Add due date for Fix the footer").or(footer)).toBeVisible();
	await page.getByLabel("Status of Swap the photos").selectOption("done");
	await expect(page.getByLabel("Due date for Swap the photos")).toBeHidden();
	await page.goto("/", { waitUntil: "networkidle" });
	await expect(due).toHaveCount(0);
	await expect(mine).toContainText("Fix the footer");
});
