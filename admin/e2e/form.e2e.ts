import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ask = (page: Page, text: string) =>
	expect(page.getByRole("heading", { level: 1, name: text })).toBeVisible();
const next = (page: Page) => page.getByRole("button", { name: "Next" }).click();
const skip = (page: Page) =>
	page.getByRole("button", { name: /^(Not sure, Jacob|No, there's no rush)/ }).click();

test.beforeEach(async ({ page }) => {
	await page.goto("/preview/form", { waitUntil: "networkidle" });
});

test("a client can finish it, mostly by tapping", async ({ page }) => {
	const errors: string[] = [];
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	page.on("pageerror", (e) => errors.push(e.message));

	await ask(page, "Hi Sam");
	await page.getByRole("button", { name: "Start" }).click();

	await ask(page, "Is this right?");
	await page.getByRole("button", { name: "Yes, that's right" }).click();

	await ask(page, "What should people do on your website?");
	await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
	await page.getByRole("button", { name: "Call me" }).click();
	await next(page);

	// Swaps a suggested page for one of their own
	await ask(page, "Which pages would you like?");
	await page.getByLabel("Add your own").fill("Our Story");
	await page.getByRole("button", { name: "Add", exact: true }).click();
	await expect(page.getByRole("alert").filter({ hasText: "up to 5" })).toBeVisible();
	await page.getByRole("button", { name: "About", exact: true }).click();
	await page.getByRole("button", { name: "Add", exact: true }).click();
	await expect(page.getByRole("button", { name: "Our Story" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await next(page);

	await ask(page, "What do you offer?");
	await page.getByRole("textbox").fill("Decks and small repairs");
	await next(page);

	await ask(page, "Do you have a logo?");
	await page.getByLabel("Link to your logo").fill("drive.google.com/drive/folders/abc");
	await next(page);

	await ask(page, "Do you have photos we can use?");
	await page.getByRole("button", { name: "Use my Instagram" }).click();
	await ask(page, "Do you have a website now?");
	await page.getByRole("button", { name: "No", exact: true }).click();

	await ask(page, "Is there a date you need it by?");
	await expect(page.getByRole("button", { name: "Previous month" })).toBeDisabled();
	await page.getByRole("button", { name: "Next month" }).click();
	await page.locator('[data-calendar-day][data-value$="-15"]:not([data-outside-month])').click();
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await ask(page, "Thank you, that's everything");
	expect(errors).toEqual([]);
});

test("every question can be skipped", async ({ page }) => {
	await page.getByRole("button", { name: "Start" }).click();
	for (let i = 0; i < 8; i++) {
		const before = await page.getByRole("heading", { level: 1 }).textContent();
		await skip(page);
		await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(before!);
	}
	await ask(page, "Thank you, that's everything");
});

test("the phone's Back button returns to the last question, with its answer", async ({ page }) => {
	await page.getByRole("button", { name: "Start" }).click();
	await page.getByRole("button", { name: "Yes, that's right" }).click();
	await page.getByRole("button", { name: "Book a time" }).click();
	await next(page);
	await ask(page, "Which pages would you like?");
	await page.goBack();
	await ask(page, "What should people do on your website?");
	await expect(page.getByRole("button", { name: "Book a time" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
});

test("a question can go to someone else", async ({ page }) => {
	await page.getByRole("button", { name: "Start" }).click();
	await page.getByRole("button", { name: "Someone else knows this" }).click();
	await page.getByLabel("Their name").fill("Alex");
	await page.getByRole("button", { name: "Ask them" }).click();
	await expect(page.getByText("Please add a phone number or an email.")).toBeVisible();
	await page.getByLabel("Phone").fill("250 555 0101");
	await page.getByRole("button", { name: "Ask them" }).click();
	await ask(page, "What should people do on your website?");
});

test("says so when a link isn't one", async ({ page }) => {
	await page.getByRole("button", { name: "Start" }).click();
	for (let i = 0; i < 5; i++) {
		const before = await page.getByRole("heading", { level: 1 }).textContent();
		await skip(page);
		await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(before!);
	}
	await page.getByLabel("Link to your photos").fill("my photos");
	await page.getByLabel("Link to your photos").blur();
	await expect(page.getByText("That doesn't look like a link.")).toBeVisible();
	await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("a lost connection keeps their place and their answer", async ({ page }) => {
	await page.goto("/preview/form?fail", { waitUntil: "networkidle" });
	await page.getByRole("button", { name: "Start" }).click();
	await page.getByRole("button", { name: "Yes, that's right" }).click();
	await expect(page.getByText("That didn't save.")).toBeVisible();
	await ask(page, "Is this right?");
	await page.getByRole("button", { name: "Yes, that's right" }).click();
	await ask(page, "What should people do on your website?");
});

for (const colorScheme of ["light", "dark"] as const)
	test(`is accessible and fits the screen in ${colorScheme}`, async ({ page }, info) => {
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await page.reload({ waitUntil: "networkidle" });
		for (let i = 0; i < 10; i++) {
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect(violations.map((v) => [i, v.id, v.nodes[0].html])).toEqual([]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await page.screenshot({ path: info.outputPath(`${i}.png`) });
			if (i === 9) break;
			const before = await page.getByRole("heading", { level: 1 }).textContent();
			await (i ? skip(page) : page.getByRole("button", { name: "Start" }).click());
			await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(before!);
		}
	});
