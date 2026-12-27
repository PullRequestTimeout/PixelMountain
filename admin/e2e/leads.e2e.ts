import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { button, check, emailsTo, heading, open, section, signIn, sql } from "./helpers.ts";

test("a lead goes from added, to emailed, to a client", async ({ page, browser }) => {
	await signIn(page);
	const id = randomUUID().slice(0, 8);
	const [business, address] = [`Lead Cafe ${id}`, `lee-${id}@example.com`];
	await open(page, "/leads/new");
	await check(page);
	await page.getByLabel("Their name").fill("Lee Example");
	await page.getByLabel("Business").fill(business);
	await button(page, "Next").click();
	await page.getByLabel("Email", { exact: false }).first().fill(address);
	await page.getByLabel("Phone").fill("250 555 0100");
	await button(page, "Next").click();
	await page.getByLabel("Why you can email them").selectOption("Their address is published");
	await expect(page.getByText("It has to be about their work")).toBeVisible();
	await check(page);
	await button(page, "Add lead").click();
	await heading(page, business);
	await open(page, new URL(page.url()).pathname);
	await check(page);

	// Nothing to show for it yet
	const emails = section(page, "Emails");
	await expect(emails).toContainText("Add where their address came from first.");
	const why = section(page, "Why you can email them");
	await button(page, "Change the reason").click();
	await why.getByLabel("The page it's on").fill("example.com/contact");
	await why.getByRole("button", { name: "Save" }).click();

	await button(page, "Write an email").click();
	await expect(emails.getByLabel("Subject")).toHaveValue(`The website for ${business}`);
	await expect(emails).toContainText("PO Box");
	await check(page);
	await button(page, "Send email").click();
	await expect(emails.getByRole("alert")).toContainText("Fill in [say what you noticed");
	expect(await emailsTo(page, address)).toEqual([]);
	await emails.getByLabel("Message").fill("Hi Lee,\n\nYour menu is hard to read on a phone.");
	await button(page, "Send email").click();
	await expect(emails).toContainText("1 sent");
	await expect(page.getByText("(in 7 days)")).toBeVisible();
	const [sent] = await emailsTo(page, address);
	expect(sent.text).toMatch(/^Hi Lee,\r?\n\r?\nYour menu/);

	// They unsubscribe
	const visitor = await (await browser.newContext()).newPage();
	await open(visitor, new URL(sent.text.match(/https?:\S+\/unsubscribe\/\S+/)![0]).pathname);
	await heading(visitor, "Stop emails from Pixel Mountain?");
	await check(visitor);
	await button(visitor, "Unsubscribe").click();
	await heading(visitor, "You're unsubscribed");
	await visitor.reload({ waitUntil: "networkidle" });
	await heading(visitor, "You're unsubscribed");
	await check(visitor);
	await visitor.context().close();
	await open(page, new URL(page.url()).pathname);
	await expect(emails).toContainText("They've unsubscribed");
	await expect(button(page, "Follow up by email")).toHaveCount(0);

	// Then go ahead anyway
	await page.getByRole("link", { name: "Make them a client" }).click();
	await heading(page, "Add client");
	await expect(page.getByLabel("Business name")).toHaveValue(business);
	await button(page, "Next").click();
	await expect(page.getByLabel("Email")).toHaveValue(address);
	await button(page, "Next").click();
	await page.getByLabel("Package").selectOption("Essential");
	await button(page, "Add client").click();
	await heading(page, business);
	await expect(section(page, "Contacts")).toContainText("Unsubscribed from all emails");
	const rows = await sql(page, "select stage, client_id from leads where email = $1", [address]);
	expect(page.url()).toContain(rows[0].client_id);
	expect(rows[0].stage).toBe("won");
});

test("the contact form adds a lead, which shows on Today", async ({ page }) => {
	const name = `Enquiry ${randomUUID().slice(0, 8)}`;
	const send = (secret: string, data: object) =>
		page.request.post("/api/leads", { headers: { authorization: `Bearer ${secret}` }, data });
	const enquiry = { name, email: `${randomUUID()}@example.com`, message: "Hi!", topic: "Photos" };
	expect((await send("wrong", enquiry)).status()).toBe(404);
	expect((await send("test-lead", { name })).status()).toBe(400);
	expect((await send("test-lead", enquiry)).status()).toBe(204);
	await signIn(page);
	await open(page, "/");
	await section(page, "Leads to answer").getByRole("link", { name }).click();
	await heading(page, name);
	await expect(section(page, "What they wrote")).toContainText("About: Photos");
	await open(page, "/leads");
	await check(page);
	await section(page, "New").getByRole("link", { name }).click();
	await heading(page, name);
	await page.getByRole("button", { name: "Delete lead" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete lead" }).click();
	await heading(page, "Leads");
	await expect(page.getByRole("link", { name })).toHaveCount(0);
});
