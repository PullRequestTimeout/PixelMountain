import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
const reload = (page: Page) => page.reload({ waitUntil: "networkidle" });

async function check(page: Page) {
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

// Ends on the page of a site that's already launched, with these on its list
async function launched(page: Page, items: string[], chosen = "Pro") {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await button(page, "Continue").click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");

	const business = `Update Bakery ${randomUUID().slice(0, 8)}`;
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	await page.getByLabel("Business name").fill(business);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Phone").fill("250 555 0100");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Package").selectOption(chosen);
	await page.getByLabel("Stage").selectOption("Management");
	await button(page, "Add client").click();
	await heading(page, business);
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await heading(page, "Website");
	await page.waitForLoadState("networkidle");
	await expect(section(page, "Client forms")).toBeHidden();
	await page.getByText("Add something").click();
	for (const item of items) {
		await page.getByLabel("What's needed", { exact: true }).and(page.locator("input")).fill(item);
		await button(page, "Add").click();
		await expect(page.getByLabel(`Status of ${item}`)).toBeVisible();
	}
	return business;
}

test("a launched site's updates can be asked for, and show on Today until they're done", async ({
	page,
	browser
}) => {
	const business = await launched(page, ["Menu", "New photos", "Old review", "Hours"]);
	const url = page.url();
	await expect(section(page, "What's needed").getByRole("heading", { level: 3 })).toHaveText(
		"Needed"
	);
	const forms = section(page, "Client forms");
	await expect(button(page, "Make a form link")).toHaveCount(0);

	// Nothing ticked
	await button(page, "Make this form link").click();
	await expect(forms.getByRole("alert")).toHaveText("Tick something to ask for.");

	const ask = async (item: string, question: string, answer: string) => {
		await forms.getByRole("checkbox", { name: item }).check();
		const row = forms.getByRole("listitem").filter({ hasText: item });
		await row.getByLabel("Your question").fill(question);
		await row.getByLabel("They answer with").selectOption(answer);
	};
	await ask("Menu", "What's new on the menu?", "A few words");
	await ask("New photos", "Can you send the new photos?", "A link to files");
	await ask("Old review", "word ".repeat(15), "Yes or no");
	await expect(forms.getByRole("checkbox", { name: "Hours" })).toBeEnabled();
	await check(page);
	await button(page, "Make this form link").click();
	await expect(forms.getByRole("alert")).toContainText("to 14 words");
	await ask("Old review", "Can we use Kim's review?", "Yes or no");
	await button(page, "Make this form link").click();
	await expect(button(page, "Copy link")).toBeVisible();
	await expect(page.getByLabel("Status of Menu")).toHaveValue("asked");
	// What's left can still be asked for
	await expect(forms.getByRole("checkbox")).toHaveCount(1);
	await expect(forms.getByRole("checkbox", { name: "Hours" })).not.toBeChecked();

	await page.goto("/", { waitUntil: "networkidle" });
	await expect(
		section(page, "Waiting on clients").getByRole("link", { name: business })
	).toContainText("4 things to come");
	await expect(section(page, "Launch dates").getByRole("link", { name: business })).toHaveCount(0);
	await page.goto(url, { waitUntil: "networkidle" });

	const href = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
	const text = decodeURIComponent(href!);
	expect(text).toContain(`I need your help with 3 things for the ${business} website.`);
	const client = await (await browser.newContext()).newPage();
	await client.goto(text.match(/http\S+$/)![0], { waitUntil: "networkidle" });
	await heading(client, "Hi Sam");
	// Jacob's own names for things stay private
	expect(await client.content()).not.toContain("Old review");
	await button(client, "Start").click();
	// All 3 are on one screen, so there are no steps
	await heading(client, "A few questions");
	await expect(client.getByRole("list", { name: "Steps" })).toHaveCount(0);
	await client.getByRole("textbox", { name: "What's new on the menu?" }).fill("Rye bread");
	await client.getByLabel("Link to your files").fill("drive.google.com/new");
	await button(client, "No").click();
	await button(client, "Finish").click();
	await heading(client, "Thank you, that's everything");

	await reload(page);
	await expect(forms).toContainText("Rye bread");
	await expect(forms.getByRole("link", { name: "drive.google.com/new" })).toBeVisible();
	for (const item of ["Menu", "New photos", "Old review"]) {
		await expect(page.getByLabel(`Status of ${item}`)).toHaveValue("received");
		await page.getByLabel(`Status of ${item}`).selectOption("done");
		await expect(page.getByLabel(`Waiting on for ${item}`)).toBeHidden();
	}
	await page.getByLabel("Status of Hours").selectOption("not_needed");
	await expect(page.getByLabel("Waiting on for Hours")).toBeHidden();
	await page.goto("/", { waitUntil: "networkidle" });
	await expect(page.getByRole("link", { name: business })).toHaveCount(0);
});

test("forms aren't offered while a project is paused, and suit work that isn't a website", async ({
	page
}) => {
	await launched(page, ["Shot list"], "Weddings & events");
	const forms = section(page, "Client forms");
	await forms.getByRole("checkbox", { name: "Shot list" }).check();
	await forms.getByLabel("Your question").fill("Who should be in the group photos?");
	await button(page, "Make this form link").click();
	const href = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
	expect(decodeURIComponent(href!)).toContain(
		'I need one thing from you for your project: "Who should be in the group photos?"'
	);

	await button(page, "Cancel form for Sam Example").click();
	await button(page, "Cancel the form").click();
	await expect(forms.getByRole("checkbox", { name: "Shot list" })).toBeVisible();
	await button(page, "Edit details").click();
	await page.getByLabel("Stage").selectOption("Paused");
	await button(page, "Save").first().click();
	await expect(forms).toBeHidden();
});

test("a draft can be approved or sent back, with a link to look at and choices to pick from", async ({
	page,
	browser
}) => {
	await launched(page, ["Home page text", "Style"]);
	const forms = section(page, "Client forms");
	const fill = async (item: string, question: string, kind: string) => {
		await forms.getByRole("checkbox", { name: item }).check();
		const row = forms.getByRole("listitem").filter({ hasText: item });
		await row.getByLabel("Your question").fill(question);
		await row.getByLabel("They answer with").selectOption(kind);
		return row;
	};
	const text = await fill("Home page text", "Does this sound right?", "Yes, or what to change");
	await text.getByLabel(/^Link for them/).fill("https://docs.example.com/draft");
	const look = await fill("Style", "Which do you like best?", "One of your choices");
	await look.getByLabel(/^Up to 6 choices/).fill("Bright");
	await check(page);
	await button(page, "Make this form link").click();
	await expect(forms.getByRole("alert")).toHaveText("Give them at least 2 choices.");
	await look.getByLabel(/^Up to 6 choices/).fill("Bright\nDark\n\nBright");
	await button(page, "Make this form link").click();

	const href = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
	const link = decodeURIComponent(href!).match(/http\S+$/)![0];
	await expect(page.getByRole("link", { name: "Answer on a call" })).toHaveAttribute("href", link);
	const client = await (await browser.newContext()).newPage();
	await client.emulateMedia({ reducedMotion: "reduce" });
	await client.goto(link, { waitUntil: "networkidle" });
	await button(client, "Start").click();
	await expect(client.getByRole("link", { name: /^Take a look first/ })).toHaveAttribute(
		"href",
		"https://docs.example.com/draft"
	);
	await check(client);
	// Only asked once they've said it isn't right
	const change = client.getByRole("textbox", { name: "What would you change?" });
	await expect(change).toHaveCount(0);
	await button(client, "Not quite").click();
	await change.fill("We don't sell pies");
	await expect(
		client.getByRole("group", { name: "Which do you like best?" }).getByRole("button")
	).toHaveText(["Bright", "Dark"]);
	await button(client, "Dark").click();
	await button(client, "Finish").click();
	await heading(client, "Thank you, that's everything");
	await reload(page);
	for (const words of ["Not quite", "We don't sell pies", "Dark"])
		await expect(forms).toContainText(words);
});

test("more than 3 questions go in numbered steps", async ({ page, browser }) => {
	const items = ["Menu", "Hours", "Team", "Story"];
	await launched(page, items);
	const forms = section(page, "Client forms");
	for (const item of items) {
		await forms.getByRole("checkbox", { name: item }).check();
		const row = forms.getByRole("listitem").filter({ hasText: item });
		await row.getByLabel("Your question").fill(`What's new with your ${item.toLowerCase()}?`);
	}
	await button(page, "Make this form link").click();
	const href = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
	const client = await (
		await browser.newContext({ viewport: { width: 360, height: 740 } })
	).newPage();
	await client.emulateMedia({ reducedMotion: "reduce" });
	await client.goto(decodeURIComponent(href!).match(/http\S+$/)![0], { waitUntil: "networkidle" });
	await button(client, "Start").click();
	await heading(client, "Step 1 of 2");
	await expect(client.getByRole("list", { name: "Steps" }).getByRole("listitem")).toHaveText([
		/^Step\s*1\s*$/,
		/^Step\s*2\s*$/
	]);
	await expect(client.getByRole("textbox")).toHaveCount(3);
	await check(client);
	if (process.env.SHOTS) await client.screenshot({ path: `${process.env.SHOTS}/step1.png` });
	await client.getByRole("textbox").first().fill("Rye bread");
	await button(client, "Next").click();
	// One question by itself is its own heading
	await expect(client.getByRole("heading", { level: 1 })).toContainText("What's new with your");
	await expect(client.getByRole("textbox")).toHaveCount(1);
	await check(client);
	if (process.env.SHOTS) await client.screenshot({ path: `${process.env.SHOTS}/step2.png` });
	await client.getByRole("textbox").fill("We moved");
	await button(client, "Finish").click();
	await heading(client, "Thank you, that's everything");
	await reload(page);
	for (const words of ["Rye bread", "We moved"]) await expect(forms).toContainText(words);
});
