import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
// Loads the page again, so what's shown came from the database
const reload = (page: Page) => page.reload({ waitUntil: "networkidle" });

async function check(page: Page) {
	// Colours are only right once everything has faded in
	await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
	// Not the "Saved" messages: they're see-through while they fade
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

// Ends on the new project's page, and returns the business's name. Tests share a database, so each needs its own
async function addClient(page: Page, chosen = "Essential", stage = "Intake") {
	const business = `Test Bakery ${randomUUID().slice(0, 8)}`;
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	await page.getByLabel("Business name").fill(business);
	await page.getByLabel("Main contact").fill("Sam Example");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Email").fill("sam@example.com");
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await page.getByLabel("Package").selectOption(chosen);
	await page.getByLabel("Stage").selectOption(stage);
	await button(page, "Add client").click();
	// Lands on the client, not back on a form
	await heading(page, business);
	await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
	await section(page, "Projects").getByRole("link", { name: "Website" }).click();
	await heading(page, "Website");
	return business;
}

test.beforeEach(async ({ page }) => {
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(`ready-${randomUUID()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await page.getByRole("button", { name: "Continue" }).click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");
});

test("a new client gets a project with a starting list, and shows on Today", async ({ page }) => {
	const errors: string[] = [];
	page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
	page.on("pageerror", (e) => errors.push(e.message));

	const business = await addClient(page);
	for (const count of ["5 outstanding", "4 outstanding", "1 outstanding"])
		await expect(section(page, "What's needed").getByText(count)).toBeVisible();
	await expect(section(page, "What we already know")).toContainText(business);
	await expect(section(page, "What we already know")).toContainText("sam@example.com");
	await expect(section(page, "Timeline")).toContainText("Project added");
	await check(page);

	await page.getByRole("link", { name: "Today", exact: true }).click();
	const mine = section(page, "Waiting on me").getByRole("link", { name: business });
	await expect(mine).toContainText("1 thing for you to do");
	const theirs = section(page, "Waiting on clients").getByRole("link", { name: business });
	await expect(theirs).toContainText("9 things to come");
	await check(page);
	expect(errors).toEqual([]);
});

test("other kinds of project start with an empty list", async ({ page }) => {
	await addClient(page, "Weddings & events");
	await expect(page.getByText("Nothing on the list.")).toBeVisible();
});

test("a launched site can be added straight into management", async ({ page }) => {
	const business = await addClient(page, "Pro", "Management");
	await expect(section(page, "Details")).toContainText("Management");
	await expect(page.getByText("Nothing on the list.")).toBeVisible();
	await page.getByRole("link", { name: "Clients", exact: true }).click();
	const listed = section(page, "Management").getByRole("link", { name: business });
	await expect(listed).toContainText("Website (management)");
	await page.getByRole("link", { name: "Today", exact: true }).click();
	await heading(page, "Today");
	await expect(page.getByRole("link", { name: business })).toHaveCount(0);
});

test("a group stays open as its last item is finished, then starts closed", async ({ page }) => {
	await addClient(page);
	await page.waitForLoadState("networkidle");
	const last = page.getByLabel("Status of Date they need it by");
	await last.selectOption("Not needed");
	await expect(page.getByText("All done")).toBeVisible();
	await expect(last).toBeVisible();
	await reload(page);
	await expect(last).toBeHidden();
	await page.getByText("Nice to have").first().click();
	await expect(last).toHaveValue("not_needed");
});

test("adding a client goes a step at a time, and checks each one", async ({ page, baseURL }) => {
	await page.goto("/clients/new", { waitUntil: "networkidle" });
	const steps = page.getByRole("list", { name: "Steps" });
	const current = steps.locator("[aria-current=step]");
	await page.getByLabel("Main contact").fill("Sam");
	await button(page, "Next").click();
	await expect(current).toContainText("Client");
	await expect(page.getByLabel("Business name")).toBeFocused();
	await page.getByLabel("Business name").fill("Bakery");
	// Enter moves on, and doesn't send it
	await page.getByLabel("Business name").press("Enter");
	await expect(current).toContainText("Contact");
	await expect(page.getByLabel("Email")).toBeFocused();
	await page.getByLabel("Email").fill("sam at example");
	await button(page, "Next").click();
	await expect(current).toContainText("Contact");
	await page.getByLabel("Email").fill("sam@example.com");
	await button(page, "Next").click();
	await expect(current).toContainText("Project");
	await check(page);
	await button(page, "Add client").click();
	await expect(page.getByLabel("Package")).toBeFocused();

	// Going back keeps everything, and an earlier mistake is caught at the end
	await steps.getByRole("button", { name: /Client/ }).click();
	await expect(page.getByLabel("Main contact")).toHaveValue("Sam");
	await page.getByLabel("Business name").fill("");
	await steps.getByRole("button", { name: /Project/ }).click();
	await page.getByLabel("Package").selectOption("Essential");
	await button(page, "Add client").click();
	await expect(page.getByLabel("Business name")).toBeFocused();

	// The server checks as well
	const send = async (form: object) => {
		const response = await page.request.post("/clients/new", {
			form: { contact: "Sam", project: "Website", package: "essential", stage: "intake", ...form },
			headers: { accept: "application/json", origin: baseURL!, "x-sveltekit-action": "true" }
		});
		return JSON.stringify(await response.json());
	};
	expect(await send({ business: "", email: "" })).toContain("Add the business name.");
	expect(await send({ business: "Bakery", email: "sam at example" })).toContain(
		"That email doesn't look right."
	);
});

test("changing an item saves it and passes it over", async ({ page }) => {
	await addClient(page);
	await page.waitForLoadState("networkidle");
	const status = page.getByLabel("Status of Logo");
	const waiting = page.getByLabel("Waiting on for Logo");
	await expect(waiting).toHaveValue("client");
	await status.selectOption("Received");
	await expect(waiting).toHaveValue("me");
	await expect(section(page, "Timeline")).toContainText("Logo: received");
	await status.selectOption("Done");
	await expect(page.getByText("4 outstanding")).toHaveCount(2);
	await expect(waiting).toBeHidden();
	await reload(page);
	await expect(status).toHaveValue("done");

	// Two quick changes both count
	const pages = page.getByLabel("Status of Which pages they want");
	await pages.selectOption("Asked");
	await pages.selectOption("Stand-in");
	await expect(section(page, "Timeline")).toContainText("Which pages they want: stand-in");
	await reload(page);
	await expect(pages).toHaveValue("stand_in");

	// A failed save goes back to what's stored
	await page.route("**/projects/**", (route) =>
		route.request().method() === "POST" ? route.abort() : route.continue()
	);
	await status.selectOption("Needed");
	await expect(page.getByRole("alert").filter({ hasText: "didn't save" })).toBeVisible();
	await expect(status).toHaveValue("done");
});

test("items can be added and removed", async ({ page }) => {
	await addClient(page);
	await page.waitForLoadState("networkidle");
	await page.getByText("Add something").click();
	await page.getByLabel("What's needed", { exact: true }).last().fill("Menu as a PDF");
	await page.getByLabel("Priority").selectOption("Nice to have");
	await button(page, "Add").click();
	await expect(page.getByLabel("Status of Menu as a PDF")).toBeVisible();
	await expect(page.getByText("2 outstanding")).toBeVisible();

	await page.getByRole("button", { name: "Remove Menu as a PDF" }).click();
	await expect(page.getByRole("alertdialog")).toBeVisible();
	await check(page);
	await page.getByRole("button", { name: "Keep it" }).click();
	await expect(page.getByRole("alertdialog")).toBeHidden();
	await reload(page);
	await expect(page.getByLabel("Status of Menu as a PDF")).toBeVisible();
	await page.getByRole("button", { name: "Remove Menu as a PDF" }).click();
	await button(page, "Remove").click();
	await expect(page.getByLabel("Status of Menu as a PDF")).toBeHidden();
	await expect(page.getByRole("alertdialog")).toBeHidden();
	await expect(page.getByText("1 outstanding")).toBeVisible();
});

test("project details, what's known and notes are kept", async ({ page }) => {
	const business = await addClient(page);
	await page.waitForLoadState("networkidle");
	await button(page, "Edit details").click();
	await expect(page.getByLabel("Project name")).toBeFocused();
	await check(page);
	await page.getByLabel("Stage").selectOption("Building");
	await page.getByRole("button", { name: /^Launch date/ }).click();
	const picker = page.getByRole("dialog", { name: "Launch date" });
	await picker.getByLabel("Year").selectOption("2030");
	await picker.getByLabel("Month", { exact: true }).selectOption("May");
	await picker
		.locator('[data-calendar-day][data-value="2030-05-01"]:not([data-outside-month])')
		.click();
	await expect(picker).toBeHidden();
	await button(page, "Save").first().click();
	await expect(section(page, "Timeline")).toContainText("Moved to Building");
	await expect(section(page, "Timeline")).toContainText("Launch date set to May 1, 2030");

	await expect(page).toHaveTitle(`Website, ${business} | Pixel Mountain Admin`);
	const known = section(page, "What we already know");
	await expect(button(page, "Edit details")).toBeFocused();
	await button(page, "Edit what we know").click();
	await expect(known.getByRole("textbox")).toHaveCount(3);
	await known.getByRole("button", { name: /Business/ }).click();
	await known.getByLabel("Type of business").selectOption("Food and drink");
	await known.getByRole("button", { name: /Services/ }).click();
	await known.getByLabel("What they offer").fill("Bread\n\nCakes\nBread");
	await known.getByRole("button", { name: /Contact/ }).click();
	// Saved with Enter, straight from the field
	await known.getByLabel("Phone").fill("2505550100");
	await known.getByLabel("Phone").press("Enter");
	await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();
	const notes = section(page, "Private notes");
	await notes.getByRole("textbox").fill("Closed on <b>Mondays</b>");
	await notes.getByRole("button", { name: "Save" }).click();
	await expect(notes.getByRole("button", { name: "Save" })).toBeEnabled();
	await expect(notes.getByRole("button", { name: "Save" })).toHaveText("Save");

	await reload(page);
	await expect(section(page, "Details")).toContainText("Building");
	await expect(known).toContainText("Food and drink");
	await expect(known).toContainText("+1 (250) 555 - 0100");
	await expect(known).toContainText("Bread, Cakes");
	await expect(notes.getByRole("textbox")).toHaveValue("Closed on <b>Mondays</b>");

	await page.getByRole("link", { name: "Today", exact: true }).click();
	await expect(section(page, "Launch dates")).toContainText(business);
	await expect(section(page, "Waiting on me").getByRole("link", { name: business })).toContainText(
		/Building, launches May 1, 2030 \(in \d+ days\)/
	);
});

test("leaving with unsaved changes asks first", async ({ page }) => {
	await addClient(page);
	await page.waitForLoadState("networkidle");
	await section(page, "Private notes").getByRole("textbox").fill("Not saved");
	const answers: string[] = [];
	page.on("dialog", async (dialog) => {
		answers.push(dialog.message());
		await (answers.length === 1 ? dialog.dismiss() : dialog.accept());
	});
	const clients = page.getByRole("link", { name: "Clients", exact: true });
	await clients.click();
	await expect.poll(() => answers.length).toBe(1);
	await heading(page, "Website");
	await clients.click();
	await heading(page, "Clients");
	expect(answers).toEqual(Array(2).fill("Leave without saving your changes?"));
});

test("clients can be found, changed and deleted", async ({ page }) => {
	const business = await addClient(page);
	await page.getByRole("link", { name: "Clients", exact: true }).click();
	await heading(page, "Clients");
	await page.waitForLoadState("networkidle");
	await page.getByLabel("Search").fill("nobody at all");
	await expect(page.getByText('Nobody matches "nobody at all".')).toBeVisible();
	await page.getByLabel("Search").fill(business.toUpperCase());
	await check(page);
	await page.getByRole("link", { name: business }).click();
	await heading(page, business);
	await page.waitForLoadState("networkidle");
	await check(page);

	await button(page, "Heard from them").click();
	await expect(page.getByText(/^Last heard from/)).toBeVisible();

	await section(page, "Private notes").getByRole("textbox").fill("Prefers to text");
	await section(page, "Private notes").getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();
	await button(page, "Edit name").click();
	await page.getByLabel("Business name").fill(`${business} Ltd`);
	await page.getByRole("button", { name: "Save" }).first().click();
	await heading(page, `${business} Ltd`);
	await reload(page);
	await heading(page, `${business} Ltd`);
	await expect(section(page, "Private notes").getByRole("textbox")).toHaveValue("Prefers to text");

	const contacts = section(page, "Contacts");
	await button(page, "Add contact").click();
	await page.getByLabel("Name", { exact: true }).fill("Alex Example");
	await button(page, "Add contact").click();
	await expect(contacts).toContainText("Alex Example");
	await expect(contacts).toContainText("Sam Example (main contact)");
	await button(page, "Make main contact").click();
	await expect(contacts).toContainText("Alex Example (main contact)");
	await expect(contacts).not.toContainText("Sam Example (main contact)");
	await page.getByRole("button", { name: "Edit Sam Example" }).click();
	await contacts.getByLabel("Phone").fill("250 555 0100");
	await contacts.getByLabel("Phone").blur();
	await expect(contacts.getByLabel("Phone")).toHaveValue("+1 (250) 555 - 0100");
	await contacts.getByRole("button", { name: "Save" }).click();
	await expect(contacts.getByRole("link", { name: "+1 (250) 555 - 0100" })).toHaveAttribute(
		"href",
		"tel:+12505550100"
	);
	await page.getByRole("button", { name: "Remove Sam Example" }).click();
	await button(page, "Remove").click();
	await expect(contacts).not.toContainText("Sam Example");

	await page.getByText("Add project").first().click();
	await page.getByLabel("Project name").fill("Photos");
	await page.getByLabel("Package").selectOption("Website photography");
	await button(page, "Add project").click();
	await heading(page, "Photos");
	await expect(section(page, "Timeline")).toContainText("Heard from them");

	await page.getByRole("link", { name: business }).click();
	await heading(page, business);
	const address = page.url();
	await page.waitForLoadState("networkidle");
	await button(page, "Delete client").click();
	await expect(page.getByRole("alertdialog")).toContainText("can't be undone");
	await page.getByRole("button", { name: "Keep it" }).click();
	await reload(page);
	await heading(page, business);
	await button(page, "Delete client").click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete client" }).click();
	await heading(page, "Clients");
	await page.goto(address);
	await heading(page, "This isn't here");
});

test("both themes and an address that isn't an ID work", async ({ page }) => {
	await addClient(page);
	await page.waitForLoadState("networkidle");
	await page.getByRole("switch", { name: "Dark mode" }).click();
	await page.waitForTimeout(800);
	await check(page);
	expect((await page.goto("/clients/not-an-id"))?.status()).toBe(404);
});
