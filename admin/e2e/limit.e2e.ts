import { expect, test } from "@playwright/test";

// Every browser test comes from the same address, so this has its own project that runs after the rest
test("too many wrong passwords are refused, even once the right one is entered", async ({
	page
}) => {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill("ready-limit@example.com");
	const alert = page.getByRole("alert");
	const attempt = async (password: string) => {
		await page.getByLabel("Password", { exact: true }).fill(password);
		const reply = page.waitForResponse((r) => r.request().method() === "POST");
		await page.getByRole("button", { name: "Continue" }).click();
		await reply;
		await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
	};
	// A few can be left over from other tests
	await expect(async () => {
		await attempt("wrong");
		await expect(alert).toHaveText("Too many tries. Wait 15 minutes, then try again.", {
			timeout: 500
		});
	}).toPass();
	await attempt("right password");
	await expect(alert).toContainText("Too many tries");
	await expect(page).toHaveURL("/sign-in");
});
