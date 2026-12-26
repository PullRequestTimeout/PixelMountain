import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const account = (kind: string) => `${kind}-${randomUUID()}@example.com`;
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

async function password(page: Page, email: string, value = "right password") {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password", { exact: true }).fill(value);
	await page.getByRole("button", { name: "Continue" }).click();
}

// It's sent once the last digit is in
const code = (page: Page, value: string) => page.getByLabel("6-digit code").fill(value);

async function paste(page: Page, text: string) {
	await page.getByLabel("6-digit code").evaluate((input, text) => {
		const clipboardData = new DataTransfer();
		clipboardData.setData("text/plain", text);
		input.dispatchEvent(
			new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
		);
	}, text);
}

const noProblems = async (page: Page) =>
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

test("signed-out visitors only reach the sign-in page", async ({ page, request }) => {
	for (const path of ["/", "/sign-in/code", "/sign-in/setup", "/anything"]) {
		await page.goto(path);
		await expect(page).toHaveURL("/sign-in");
	}
	await heading(page, "Sign in");
	await noProblems(page);
	const data = await request.get("/__data.json");
	expect(await data.json()).toMatchObject({ type: "redirect", location: "/sign-in" });
});

test("a wrong password is refused, and the email is kept", async ({ page }) => {
	const email = account("ready");
	await password(page, email, "wrong");
	await expect(page.getByRole("alert")).toHaveText("That email or password isn't right.");
	await expect(page.getByLabel("Email")).toHaveValue(email);
});

test("the first sign-in sets up two-factor", async ({ page }) => {
	const errors: string[] = [];
	page.on("console", (m) => /Content Security/.test(m.text()) && errors.push(m.text()));
	await password(page, account("new"));
	await heading(page, "Set up two-factor");
	await page.goto("/");
	await expect(page).toHaveURL("/sign-in/setup");

	await page.waitForLoadState("networkidle");
	await page.getByRole("button", { name: "Start" }).click();
	const qr = page.getByRole("img", { name: "QR code" });
	await expect(qr).toBeVisible();
	await expect
		.poll(() => qr.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
		.toBe(true);
	await expect(page.getByText("TESTSECRET")).toBeVisible();
	await noProblems(page);

	// A wrong code keeps the QR code on screen
	await code(page, "000000");
	await expect(page.getByRole("alert")).toContainText("didn't work");
	await expect(qr).toBeVisible();
	await paste(page, "123 456");
	await heading(page, "Today");
	expect(errors).toEqual([]);
});

test("a password alone isn't enough, and the session stays out of scripts", async ({ page }) => {
	await password(page, account("ready"));
	await heading(page, "Enter your code");
	await noProblems(page);
	await page.goto("/");
	await expect(page).toHaveURL("/sign-in/code");

	await page.waitForLoadState("networkidle");
	await code(page, "000000");
	await expect(page.getByRole("alert")).toContainText("didn't work");
	await code(page, "123456");
	await heading(page, "Today");
	await noProblems(page);

	const cookies = (await page.context().cookies()).filter((c) => c.name.startsWith("sb-"));
	expect(cookies.length).toBeGreaterThan(0);
	for (const cookie of cookies) {
		expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
		expect(cookie.expires - Date.now() / 1000).toBeLessThan(8 * 24 * 60 * 60);
	}
	expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");
});

test("too many wrong codes are refused, even after signing in again", async ({ page }) => {
	const email = account("ready");
	await password(page, email);
	await heading(page, "Enter your code");
	await page.waitForLoadState("networkidle");
	for (let tries = 0; tries < 10; tries++) {
		const reply = page.waitForResponse((r) => r.request().method() === "POST");
		await code(page, "000000");
		await reply;
		await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
	}
	await code(page, "123456");
	await expect(page.getByRole("alert")).toHaveText("Too many tries. Wait an hour, then try again.");
	await page.getByRole("button", { name: "Use another account" }).click();
	await expect(page).toHaveURL("/sign-in");
	await password(page, email);
	await heading(page, "Enter your code");
	await page.waitForLoadState("networkidle");
	await code(page, "123456");
	await expect(page.getByRole("alert")).toContainText("Too many tries");
});

test("the password can be shown, and is hidden again when it's sent", async ({ page }) => {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	const field = page.getByLabel("Password", { exact: true });
	const toggle = page.getByRole("button", { name: "Show password" });
	const email = account("ready");
	await page.getByLabel("Email").fill(email);
	await field.fill("wrong");
	await expect(field).toHaveAttribute("type", "password");
	await toggle.click();
	await expect(field).toHaveAttribute("type", "text");
	await expect(field).toHaveValue("wrong");
	await expect(page.getByLabel("Email")).toHaveValue(email);
	await expect(toggle).toHaveAttribute("aria-pressed", "true");
	await noProblems(page);
	await page.getByRole("button", { name: "Continue" }).click();
	await expect(page.getByRole("alert")).toContainText("isn't right");
	await expect(field).toHaveAttribute("type", "password");
});

test("a code can be typed straight away, and a wrong one clears for the next", async ({ page }) => {
	let sent = 0;
	page.on("request", (r) => r.method() === "POST" && r.url().endsWith("/sign-in/code") && sent++);
	await password(page, account("ready"));
	await heading(page, "Enter your code");
	const field = page.getByLabel("6-digit code");
	await expect(field).toBeFocused();
	// Letters are ignored, and nothing is sent early
	await page.keyboard.type("00a000");
	await expect(field).toHaveValue("00000");
	expect(sent).toBe(0);
	await page.keyboard.type("0");
	await expect(page.getByRole("alert")).toContainText("didn't work");
	await expect(field).toHaveValue("");
	await expect(field).toBeFocused();
	await page.keyboard.type("123456");
	await heading(page, "Today");
	expect(sent).toBe(2);
});

test("a code from over 12 hours ago doesn't count", async ({ page }) => {
	await password(page, account("stale"));
	await code(page, "123456");
	await page.goto("/");
	await expect(page).toHaveURL("/sign-in/code");
});

test("an account that isn't the owner's is turned away", async ({ page }) => {
	await password(page, account("stranger"));
	await code(page, "123456");
	await expect(page.getByRole("alert")).toHaveText("This account isn't allowed in.");
	await page.goto("/");
	await expect(page).toHaveURL("/sign-in");
});

test("signing out everywhere ends other devices' sessions", async ({ page, browser }) => {
	const email = account("ready");
	const other = await (await browser.newContext()).newPage();
	for (const device of [page, other]) {
		await password(device, email);
		await code(device, "123456");
		await heading(device, "Today");
	}
	await page.getByRole("button", { name: "Account" }).click();
	await page.getByRole("button", { name: "Sign out everywhere" }).click();
	await expect(page).toHaveURL("/sign-in");
	await other.goto("/");
	await expect(other).toHaveURL("/sign-in");
	await other.context().close();
});
