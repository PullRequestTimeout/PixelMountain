import AxeBuilder from "@axe-core/playwright";
import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const FAKE = "http://localhost:5199";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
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

async function password(page: Page, email: string, value = "right password") {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password", { exact: true }).fill(value);
	await button(page, "Continue").click();
	await heading(page, "Enter your code");
	await page.waitForLoadState("networkidle");
}

test("a page opened while signed out is where sign-in ends", async ({ page }) => {
	await page.goto("/clients/new");
	await expect(page).toHaveURL("/sign-in");
	await password(page, `ready-${randomUUID()}@example.com`);
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Add client");
});

test("the password can be changed, and other devices are signed out", async ({ page, browser }) => {
	const email = `ready-${randomUUID()}@example.com`;
	const other = await (await browser.newContext()).newPage();
	for (const device of [page, other]) {
		await password(device, email);
		await device.getByLabel("6-digit code").fill("123456");
		await heading(device, "Today");
	}
	await page.waitForLoadState("networkidle");
	await button(page, "Account").click();
	await page.getByRole("link", { name: "Settings" }).click();
	await heading(page, "Settings");
	await expect(button(page, "Sign out")).toBeHidden();
	await expect(section(page, "Recent activity")).toContainText("Signed in (Chrome on");
	await check(page);

	const change = section(page, "Change your password");
	const fill = async (first: string, second = first) => {
		await change.getByLabel(/^New password/).fill(first);
		await change.getByLabel("The same again").fill(second);
		await button(page, "Change password").click();
	};
	await fill("a much better one", "a much better two");
	await expect(change.getByRole("alert")).toHaveText("The two don't match.");
	await fill("right password");
	await expect(change.getByRole("alert")).toHaveText("That's already your password.");

	await fill("a much better one");
	await expect(page.getByText("Password changed", { exact: true }).first()).toBeVisible();

	await other.goto("/");
	await expect(other).toHaveURL("/sign-in");
	await password(other, email, "a much better one");
	await other.context().close();
});

test("changing the password needs a code from the last few minutes", async ({ page, baseURL }) => {
	await password(page, `earlier-${randomUUID()}@example.com`);
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");
	await page.goto("/account", { waitUntil: "networkidle" });
	const field = page.getByLabel(/^New password/);
	await expect(field).toBeHidden();
	const text = "a much better one";
	const refused = await page.request.post("/account?/password", {
		form: { password: text, again: text },
		headers: { accept: "application/json", origin: baseURL!, "x-sveltekit-action": "true" }
	});
	expect(await refused.json()).toMatchObject({ type: "failure", status: 403 });
	await check(page);
	await page.getByLabel("6-digit code").fill("123456");
	await expect(field).toBeVisible();
});

test("a forgotten password can be reset by email, but not without a code", async ({ page }) => {
	await page.goto("/sign-in/reset?code=made-up");
	await expect(page).toHaveURL("/sign-in/forgot?expired");
	await expect(page.getByRole("status")).toContainText("Ask for a new one");

	const email = `ready-${randomUUID()}@example.com`;
	await password(page, email);
	await button(page, "Use another account").click();
	await page.waitForLoadState("networkidle");
	await page.getByRole("link", { name: "Forgot your password?" }).click();
	await heading(page, "Reset your password");
	await check(page);
	await page.waitForLoadState("networkidle");
	await page.getByLabel("Email").fill(email);
	// Only once, because every test shares the limit of 3 an hour
	await button(page, "Email me a link").click();
	await expect(page.getByRole("status")).toContainText("a link is on its way");

	const sent = (await (await page.request.get(`${FAKE}/emails`)).json()) as {
		to: string;
		reset?: string;
	}[];
	const reset = sent.find((e) => e.to === email)?.reset;
	expect(new URL(reset!).pathname).toBe("/sign-in/reset");

	await page.goto(`/sign-in/reset?code=${encodeURIComponent(email)}`);
	await expect(page).toHaveURL("/sign-in/code");
	await page.goto("/account");
	await expect(page).toHaveURL("/sign-in/code");
	await page.waitForLoadState("networkidle");
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Settings");
	await expect(page.getByLabel(/^New password/)).toBeVisible();
});

test("a bounced email shows on the client until they're saved again", async ({ page }) => {
	await password(page, `ready-${randomUUID()}@example.com`);
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");
	const id = randomUUID().slice(0, 8);
	const address = `sam-${id}@example.com`;
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	await page.getByLabel("Business name").fill(`Bounce Bakery ${id}`);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Email").fill(address);
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Package").selectOption("Essential");
	await button(page, "Add client").click();
	await heading(page, `Bounce Bakery ${id}`);
	const client = page.url();
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await heading(page, "Website");
	await page.waitForLoadState("networkidle");
	await button(page, "Make a form link").click();
	await button(page, "Email it").click();
	await button(page, "Send email").click();
	await expect(page.getByText(/^Emailed/)).toBeVisible();

	const all = (await (await page.request.get(`${FAKE}/emails`)).json()) as {
		to: string[];
		tags: { name: string; value: string }[];
	}[];
	const [tag] = all.find((e) => e.to.includes(address))!.tags;
	const body = JSON.stringify({
		type: "email.bounced",
		data: { to: [address], bounce: { type: "Permanent" }, tags: { [tag.name]: tag.value } }
	});
	const timestamp = String(Math.floor(Date.now() / 1000));
	const sign = (key: string) =>
		createHmac("sha256", key).update(`msg-${id}.${timestamp}.${body}`).digest("base64");
	const report = (key: string) =>
		page.request.post("/api/webhooks/resend", {
			data: body,
			headers: {
				"content-type": "application/json",
				"svix-id": `msg-${id}`,
				"svix-timestamp": timestamp,
				"svix-signature": `v1,${sign(key)}`
			}
		});
	expect((await report("wrong")).status()).toBe(404);
	expect((await report("test-webhook-secret")).status()).toBe(204);

	await page.reload({ waitUntil: "networkidle" });
	await button(page, "Email it again").click();
	await expect(page.getByText("The last email to Sam Example bounced.")).toBeVisible();
	await expect(button(page, "Send email")).toBeHidden();
	await page.goto(client, { waitUntil: "networkidle" });
	const contacts = section(page, "Contacts");
	await expect(contacts).toContainText("bounced");
	await check(page);
	await contacts.getByRole("button", { name: "Edit" }).click();
	await button(page, "Save").first().click();
	await expect(contacts).not.toContainText("bounced");
});
