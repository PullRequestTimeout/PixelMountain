import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

async function check(page: Page) {
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

for (const [size, width] of [
	["a small phone", 360],
	["desktop", 1280]
] as const)
	test(`a finished form shows under the bell until it's seen, on ${size}`, async ({
		page,
		browser
	}, info) => {
		await page.setViewportSize({ width, height: 800 });
		// Test browsers have no app icon, so this keeps the last number it was given
		await page.addInitScript(() => {
			Object.assign(Navigator.prototype, {
				setAppBadge: async (count: number) =>
					void (document.documentElement.dataset.icon = `${count}`),
				clearAppBadge: async () => void (document.documentElement.dataset.icon = "none")
			});
		});
		const icon = page.locator("html");

		await page.goto("/sign-in", { waitUntil: "networkidle" });
		await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
		await page.getByLabel("Password", { exact: true }).fill("right password");
		await button(page, "Continue").click();
		await page.getByLabel("6-digit code").fill("123456");
		await heading(page, "Today");
		await page.waitForLoadState("networkidle");
		// Clears whatever the other tests left
		await page.getByRole("button", { name: /^Notifications/ }).click();
		await expect(button(page, "Notifications")).toBeVisible();
		await page.keyboard.press("Escape");

		const finish = async () => {
			const business = `Bell Bakery ${randomUUID().slice(0, 8)}`;
			await page.goto("/clients/new", { waitUntil: "networkidle" });
			await page.getByLabel("Business name").fill(business);
			await page.getByLabel("Main contact").fill("Sam Example");
			await page.getByRole("button", { name: "Next", exact: true }).click();
			await page.getByLabel("Phone").fill("250 555 0100");
			await page.getByRole("button", { name: "Next", exact: true }).click();
			await page.getByLabel("Package").selectOption("Essential");
			await button(page, "Add client").click();
			await heading(page, business);
			await section(page, "Projects").getByRole("link", { name: "Website" }).click();
			await heading(page, "Website");
			await page.waitForLoadState("networkidle");
			await button(page, "Make a form link").click();
			const href = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
			const project = new URL(page.url()).pathname;
			await page.goto("/", { waitUntil: "networkidle" });

			const client = await (await browser.newContext()).newPage();
			await client.goto(decodeURIComponent(href!).match(/http\S+$/)![0], {
				waitUntil: "networkidle"
			});
			await button(client, "Start").click();
			for (let i = 0; i < 5; i++) {
				const before = await client.getByRole("heading", { level: 1 }).textContent();
				await button(client, i < 4 ? "Next" : "Finish").click();
				await expect(client.getByRole("heading", { level: 1 })).not.toHaveText(before!);
			}
			await heading(client, "Thank you, that's everything");
			return { business, project };
		};
		// Coming back to a page that was left open
		const comeBack = () =>
			page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

		await expect(icon).toHaveAttribute("data-icon", "none");
		const first = await finish();
		await comeBack();
		await expect(button(page, "Notifications, 1 new")).toBeVisible();
		await expect(icon).toHaveAttribute("data-icon", "1");
		await check(page);

		await button(page, "Notifications, 1 new").click();
		const list = page.locator("#notification-list");
		const entry = list.getByRole("link").filter({ hasText: first.business });
		await expect(entry).toContainText("Sam Example finished the form (new)");
		await expect(entry).toContainText("Just now");
		// Seen now, but it still stands out until the list is closed
		await expect(icon).toHaveAttribute("data-icon", "none");
		await expect(entry).toContainText("(new)");
		await check(page);
		await page.screenshot({ path: info.outputPath("list.png") });
		await entry.click();
		await expect(page).toHaveURL(first.project);
		await expect(list).toBeHidden();
		await page.reload({ waitUntil: "networkidle" });
		await expect(button(page, "Notifications")).toBeVisible();

		// Opening the page it's about, without the list, counts too
		const second = await finish();
		await comeBack();
		await expect(button(page, "Notifications, 1 new")).toBeVisible();
		await page.goto(second.project, { waitUntil: "networkidle" });
		await expect(button(page, "Notifications")).toBeVisible();

		// A test stays new until the list is opened, and a second one replaces it
		for (let i = 0; i < 2; i++) await page.request.post("/api/push", { data: { do: "test" } });
		await page.goto("/", { waitUntil: "networkidle" });
		await expect(button(page, "Notifications, 1 new")).toBeVisible();
		await expect(icon).toHaveAttribute("data-icon", "1");
		await button(page, "Notifications, 1 new").click();
		await expect(list.getByRole("link", { name: /Notifications are working/ })).toHaveCount(1);
		await expect(icon).toHaveAttribute("data-icon", "none");

		// One can be cleared, then all of them, and they stay gone
		await list.getByRole("button", { name: "Clear Notifications are working" }).click();
		await expect(list.getByRole("link", { name: /Notifications are working/ })).toHaveCount(0);
		await expect(list.getByRole("heading", { name: "Notifications" })).toBeFocused();
		await expect(list.getByRole("link").filter({ hasText: second.business })).toBeVisible();
		await page.route("**/api/notifications", (route) => route.abort());
		await button(page, "Clear all").click();
		await expect(page.getByText("That didn't clear.")).toBeVisible();
		await page.unroute("**/api/notifications");
		await button(page, "Clear all").click();
		await expect(list.getByText("Nothing yet.")).toBeVisible();
		await expect(button(page, "Clear all")).toBeHidden();
		await page.reload({ waitUntil: "networkidle" });
		await button(page, "Notifications").click();
		await expect(list.getByText("Nothing yet.")).toBeVisible();
	});
