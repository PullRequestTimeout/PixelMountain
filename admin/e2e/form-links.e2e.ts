import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
const ask = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
const skip = (page: Page) =>
	page.getByRole("button", { name: /^(Not sure, Jacob|No, there's no rush)/ }).click();

// A client's own browser, signed in to nothing
async function visit(browser: Browser, link: string) {
	const page = await (await browser.newContext()).newPage();
	await page.goto(link, { waitUntil: "networkidle" });
	return page;
}

// The link is only copied, so read it from the text message's address
async function linkIn(page: Page, index = 0) {
	const href = await page.getByRole("link", { name: "Text it" }).nth(index).getAttribute("href");
	return decodeURIComponent(href!).match(/http\S+$/)![0];
}

test.beforeEach(async ({ page }) => {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await page.getByRole("button", { name: "Continue" }).click();
	await page.getByLabel("6-digit code").fill("123456");
	await ask(page, "Today");

	await page.goto("/clients/new", { waitUntil: "networkidle" });
	const business = `Form Bakery ${randomUUID().slice(0, 8)}`;
	await page.getByLabel("Business name").fill(business);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByLabel("Phone").fill("250 555 0100");
	await page.getByLabel("Package").selectOption("Essential");
	await button(page, "Add client").click();
	await ask(page, business);
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await ask(page, "Website");
	await page.waitForLoadState("networkidle");
	await button(page, "Make a form link").click();
	await expect(button(page, "Copy link")).toBeVisible();
});

test("a client's answers reach the project, and they can stop and come back", async ({
	page,
	browser
}) => {
	const forms = section(page, "Client forms");
	await expect(forms).toContainText("Not started");
	await expect(button(page, "Make a form link")).toBeHidden();
	await expect(page.getByLabel("Status of Logo")).toHaveValue("asked");
	const { violations } = await new AxeBuilder({ page }).exclude("[data-sonner-toaster]").analyze();
	expect(violations).toEqual([]);

	const link = await linkIn(page);
	let client = await visit(browser, link);
	await ask(client, "Hi Sam");
	await button(client, "Start").click();
	await button(client, "Change something").click();
	await client.getByLabel("Address").fill("1 Test St");
	await button(client, "Yes, that's right").click();
	await client.getByRole("button", { name: "Call me" }).click();
	await button(client, "Next").click();
	await ask(client, "Which pages would you like?");

	// Half-finished, but already useful
	await page.reload({ waitUntil: "networkidle" });
	await expect(forms).toContainText("2 of 8 answered");
	await expect(section(page, "What we already know")).toContainText("1 Test St");
	await expect(page.getByLabel("Status of Business details")).toHaveValue("received");
	await expect(page.getByLabel("Waiting on for Business details")).toHaveValue("me");

	client = await visit(browser, link);
	await expect(client.getByText("6 quick questions left")).toBeVisible();
	await button(client, "Carry on").click();
	await ask(client, "Which pages would you like?");
	await button(client, "Next").click();
	await ask(client, "What do you offer?");
	await client.getByRole("textbox").fill("<b>Bread</b>");
	await button(client, "Next").click();
	await ask(client, "Do you have a logo?");
	await client.getByLabel("Link to your logo").fill("drive.google.com/logo");
	await button(client, "Next").click();
	await ask(client, "Do you have photos we can use?");
	for (const next of ["Do you have a website now?", "Is there a date you need it by?"]) {
		await skip(client);
		await ask(client, next);
	}
	await skip(client);
	await ask(client, "Thank you, that's everything");
	await client.goBack();
	await client.waitForTimeout(300);
	await expect(client.getByRole("button", { name: "Next" })).toHaveCount(0);
	client = await visit(browser, link);
	await ask(client, "Thank you, that's everything");

	await page.reload({ waitUntil: "networkidle" });
	await expect(forms).toContainText("Finished");
	await expect(forms).toContainText("<b>Bread</b>");
	await expect(forms.getByRole("link", { name: "drive.google.com/logo" })).toHaveAttribute(
		"href",
		"https://drive.google.com/logo"
	);
	await expect(page.getByLabel("Status of Photos", { exact: true })).toHaveValue("needed");
	await expect(page.getByLabel("Waiting on for Photos", { exact: true })).toHaveValue("me");
	await expect(section(page, "Timeline")).toContainText("Form finished by Sam Example");

	await page.getByLabel("Only you can see these").fill("Private thoughts");
	await section(page, "Private notes").getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("Saved", { exact: true })).toBeVisible();
	await section(page, "Build brief").screenshot({ path: test.info().outputPath("brief.png") });
	const started = page.waitForEvent("download");
	await page.getByRole("link", { name: "Download the brief" }).click();
	const download = await started;
	expect(download.suggestedFilename()).toMatch(/^form-bakery-.+-brief\.md$/);
	const brief = await readFile(await download.path(), "utf8");
	expect(brief).toContain("- Address: 1 Test St");
	expect(brief).toContain("> <b>Bread</b>");
	expect(brief).toContain("- Logo: <https://drive.google.com/logo>");
	expect(brief).toContain("- Photos: with Jacob; they weren't sure");
	expect(brief).not.toContain("Private thoughts");
	const visitor = await browser.newContext();
	const refused = await visitor.request.get(`${page.url()}/brief`, { maxRedirects: 0 });
	expect(refused.status()).toBe(303);
});

test("files promised by email stay with the client until Jacob marks them", async ({
	page,
	browser
}) => {
	const client = await visit(browser, await linkIn(page));
	// The contrast check would catch a question part way through fading in
	await client.emulateMedia({ reducedMotion: "reduce" });
	await button(client, "Start").click();
	for (const next of [
		"What should people do on your website?",
		"Which pages would you like?",
		"What do you offer?",
		"Do you have a logo?"
	]) {
		await skip(client);
		await ask(client, next);
	}
	await button(client, "Email it to Jacob").click();
	await ask(client, "Do you have a logo?");
	await expect(client.getByRole("link", { name: "hello@pixelmountain.ca" })).toBeVisible();
	expect((await new AxeBuilder({ page: client }).analyze()).violations).toEqual([]);
	await button(client, "Next").click();
	await ask(client, "Do you have photos we can use?");
	await button(client, "Email them to Jacob").click();
	await button(client, "Next").click();
	await ask(client, "Do you have a website now?");
	await skip(client);
	await ask(client, "Is there a date you need it by?");
	await skip(client);
	await ask(client, "Thank you, that's everything");
	await expect(client.getByRole("link", { name: "hello@pixelmountain.ca" })).toBeVisible();

	await page.reload({ waitUntil: "networkidle" });
	await expect(section(page, "Client forms")).toContainText("Finished");
	await expect(section(page, "Client forms")).toContainText("Sending by email");
	for (const item of ["Logo", "Photos"]) {
		await expect(page.getByLabel(`Status of ${item}`, { exact: true })).toHaveValue("asked");
		await expect(page.getByLabel(`Waiting on for ${item}`, { exact: true })).toHaveValue("client");
	}
	await page.getByLabel("Status of Logo").selectOption("received");
	await expect(page.getByLabel("Waiting on for Logo")).toHaveValue("me");
});

test("a question passed on waits for Jacob, then shows only itself", async ({ page, browser }) => {
	const client = await visit(browser, await linkIn(page));
	await button(client, "Start").click();
	await skip(client);
	await button(client, "Someone else knows this").click();
	await client.getByLabel("Their name").fill("Alex Other");
	await client.getByLabel("Phone").fill("250 555 0101");
	await button(client, "Ask them").click();
	await ask(client, "Which pages would you like?");

	await page.reload({ waitUntil: "networkidle" });
	const forms = section(page, "Client forms");
	await expect(forms).toContainText("Passed to Alex Other");
	await expect(forms).toContainText("Not sent yet");
	await button(page, "Make the link").click();
	await expect(page.getByRole("link", { name: "Text it" })).toHaveCount(2);

	const other = await visit(browser, await linkIn(page));
	await ask(other, "Hi Alex");
	await expect(other.getByText("1 quick question about")).toBeVisible();
	expect(await other.content()).not.toContain("0100");
	await button(other, "Start").click();
	await other.getByRole("button", { name: "Book a time" }).click();
	await button(other, "Next").click();
	await ask(other, "Thank you, that's everything");
	await page.reload({ waitUntil: "networkidle" });
	await expect(page.getByLabel("Status of What people should do on the site")).toHaveValue(
		"received"
	);
});

test("a link only does what its form allows, and stops when cancelled", async ({
	page,
	browser
}) => {
	const link = await linkIn(page);
	const post = (data: object) => page.request.post(link, { data });
	const answer = { do: "save", question: "domain", value: "No", skipped: false };
	expect((await post({ ...answer, question: "approval" })).status()).toBe(400);
	expect((await post({ ...answer, value: "Maybe" })).status()).toBe(400);
	expect((await post({ ...answer, project: "x" })).status()).toBe(400);
	expect((await post({ do: "finish" })).status()).toBe(400);
	expect((await page.request.post(link, { form: { do: "finish" } })).ok()).toBe(false);
	expect((await post(answer)).status()).toBe(200);

	const client = await visit(browser, link);
	await button(page, "Cancel form for Sam Example").click();
	await button(page, "Cancel the form").click();
	await expect(section(page, "Client forms")).toContainText("Cancelled");
	await expect(page.getByLabel("Status of Logo")).toHaveValue("needed");
	expect((await post(answer)).status()).toBe(404);

	// Someone part way through is told, instead of being asked to try again
	await button(client, "Carry on").click();
	await skip(client);
	await ask(client, "This link isn't working");
	const { violations } = await new AxeBuilder({ page: client }).analyze();
	expect(violations).toEqual([]);
	const wrong = await visit(browser, link.slice(0, -4) + "AAAA");
	await ask(wrong, "This link isn't working");

	// What's left can be asked again
	await button(page, "Make a form link").click();
	await expect(section(page, "Client forms")).toContainText("Not started");
});
