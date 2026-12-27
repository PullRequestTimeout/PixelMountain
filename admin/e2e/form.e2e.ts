import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const ask = (page: Page, text: string) =>
	expect(page.getByRole("heading", { level: 1, name: text })).toBeVisible();
const next = (page: Page) => button(page, "Next").click();
const SCREENS = [
	"Your contact details",
	"About your business",
	"About your website",
	"Your logo and photos",
	"Is there a date you need it by?"
];
// Leaves everything as it is, up to one of the screens
async function goTo(page: Page, screen: string) {
	await button(page, "Start").click();
	for (const title of SCREENS) {
		await ask(page, title);
		if (title === screen) return;
		await next(page);
	}
}

test.beforeEach(async ({ page }) => {
	await page.goto("/preview/form", { waitUntil: "networkidle" });
});

test("a client can finish it, a few questions at a time", async ({ page }) => {
	const errors: string[] = [];
	page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
	page.on("pageerror", (e) => errors.push(e.message));
	const current = page.getByRole("list", { name: "Steps" }).locator("[aria-current=step]");

	await ask(page, "Hi Sam");
	await button(page, "Start").click();
	await ask(page, "Your contact details");
	await expect(current).toHaveText(/1\s*Contact/);
	await expect(page.getByRole("textbox")).toHaveCount(3);
	await expect(page.getByLabel("Business name")).toHaveValue("Sample Decks & Renos");
	await expect(button(page, "Previous")).toHaveCount(0);
	await next(page);

	await ask(page, "About your business");
	await expect(page.getByLabel("Address")).toHaveValue("123 Example St, Rossland");
	await page.getByRole("textbox", { name: "What do you offer?" }).fill("Decks and small repairs");
	await next(page);

	await ask(page, "About your website");
	await expect(current).toHaveText(/3\s*Website/);
	await button(page, "No").click();
	await button(page, "Call me").click();
	// Swaps a suggested page for one of their own
	await page.getByLabel("Add your own").fill("Our Story");
	await button(page, "Add").click();
	await expect(page.getByRole("alert").filter({ hasText: "up to 5" })).toBeVisible();
	await button(page, "About").click();
	await button(page, "Add").click();
	await expect(button(page, "Our Story")).toHaveAttribute("aria-pressed", "true");
	await next(page);

	await ask(page, "Your logo and photos");
	await page.getByLabel("Link to your logo").fill("drive.google.com/drive/folders/abc");
	await button(page, "Use my Instagram").click();
	await next(page);

	await ask(page, "Is there a date you need it by?");
	const rush = button(page, "No, there's no rush");
	await expect(rush).toHaveAttribute("aria-pressed", "true");
	await expect(button(page, "Previous month")).toBeDisabled();
	await button(page, "Next month").click();
	await page.locator('[data-calendar-day][data-value$="-15"]:not([data-outside-month])').click();
	await expect(rush).toHaveAttribute("aria-pressed", "false");
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	await button(page, "Finish").click();
	await ask(page, "Thank you, that's everything");
	expect(errors).toEqual([]);
});

test("everything can be left empty", async ({ page }) => {
	await goTo(page, SCREENS[4]);
	await button(page, "Finish").click();
	await ask(page, "Thank you, that's everything");
});

test("going back keeps the answers, even ones that weren't saved", async ({ page }) => {
	await goTo(page, "About your website");
	await button(page, "Book a time").click();
	await button(page, "Previous").click();
	await ask(page, "About your business");
	await next(page);
	await expect(button(page, "Book a time")).toHaveAttribute("aria-pressed", "true");
	await next(page);
	await ask(page, "Your logo and photos");
	// The phone's own Back button
	await page.goBack();
	await ask(page, "About your website");
	await expect(button(page, "Book a time")).toHaveAttribute("aria-pressed", "true");
	// Straight to an earlier step, and back to the furthest one
	const steps = page.getByRole("list", { name: "Steps" });
	await expect(steps.getByRole("button")).toHaveCount(3);
	await steps.getByRole("button", { name: /Contact/ }).click();
	await ask(page, "Your contact details");
	await steps.getByRole("button", { name: /Files/ }).click();
	await ask(page, "Your logo and photos");
});

test("a question can go to someone else, and be taken back", async ({ page }) => {
	await goTo(page, "About your website");
	await button(page, "Yes").click();
	await page
		.getByRole("button", { name: "Someone else knows this (Which pages would you like?)" })
		.click();
	await ask(page, "Who should we ask?");
	await expect(page.getByRole("textbox")).toHaveCount(3);
	await page.getByLabel("Their name").fill("Alex");
	await button(page, "Ask them").click();
	await expect(page.getByText("Please add a phone number or an email.")).toBeVisible();
	await page.getByLabel("Phone").fill("250 555 0101");
	await button(page, "Ask them").click();
	await ask(page, "About your website");
	await expect(page.getByText("We'll ask Alex.")).toBeVisible();
	await expect(button(page, "Yes")).toHaveAttribute("aria-pressed", "true");
	await button(page, "I'll answer it instead").click();
	await expect(button(page, "Home")).toBeVisible();
});

test("says so when a link isn't one", async ({ page }) => {
	await goTo(page, "Your logo and photos");
	await page.getByLabel("Link to your photos").fill("my photos");
	await next(page);
	await expect(page.getByText("That doesn't look like a link.")).toHaveCount(1);
	await expect(page.getByLabel("Link to your photos")).toBeFocused();
	await ask(page, "Your logo and photos");
	await page.getByLabel("Link to your photos").fill("");
	await next(page);
	await ask(page, SCREENS[4]);
});

test("a lost connection keeps their place and their answers", async ({ page }) => {
	await page.goto("/preview/form?fail", { waitUntil: "networkidle" });
	await button(page, "Start").click();
	await page.getByLabel("Email").fill("new@example.com");
	await next(page);
	await expect(page.getByText("That didn't save.")).toBeVisible();
	await ask(page, "Your contact details");
	await expect(page.getByLabel("Email")).toHaveValue("new@example.com");
	await next(page);
	await ask(page, "About your business");
});

for (const colorScheme of ["light", "dark"] as const)
	test(`is accessible and fits the screen in ${colorScheme}`, async ({ page }, info) => {
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await page.setViewportSize({ width: Math.min(page.viewportSize()!.width, 1280), height: 800 });
		if (info.project.name === "phone") await page.setViewportSize({ width: 360, height: 740 });
		await page.reload({ waitUntil: "networkidle" });
		for (let i = 0; i < 7; i++) {
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect(violations.map((v) => [i, v.id, v.nodes[0].html])).toEqual([]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await page.screenshot({ path: info.outputPath(`${i}.png`), fullPage: true });
			if (i === 6) break;
			const before = await page.getByRole("heading", { level: 1 }).textContent();
			await page.getByRole("button", { name: /^(Start|Next|Finish)$/ }).click();
			await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(before!);
		}
	});
