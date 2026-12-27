import { expect, test, type Page } from "@playwright/test";
import { inBusinessHours } from "../src/lib/server/reminders.ts";
import {
	addClient,
	button,
	check,
	emailsTo,
	heading,
	open,
	preview,
	section,
	signIn,
	sql
} from "./helpers.ts";

async function suggested(page: Page, kind = "check_in") {
	const client = await addClient(page);
	const [{ id }] = await sql(
		page,
		`insert into messages (kind, key, client_id, project_id, contact_id, subject, body)
		 values ($1, $2, $3, $4, $5, 'How it''s going', 'Hi Sam, all is well.') returning id`,
		[kind, `${kind}:${client.project}`, client.client, client.project, client.contact]
	);
	return { ...client, id };
}

test.beforeEach(({ page }) => signIn(page));

test("a check-in shows on Today, can be changed, and is sent once", async ({ page }) => {
	const { business, address, id } = await suggested(page);
	await open(page, "/");
	await check(page);
	await section(page, "Ready to send")
		.getByRole("link", { name: `Check in with ${business}?` })
		.click();
	await heading(page, `Check in with ${business}?`);
	await open(page, `/messages/${id}`);
	await expect(preview(page)).toContainText("Hi Sam, all is well.");
	await check(page);
	await expect(page.getByRole("link", { name: "Text it" })).toHaveAttribute(
		"href",
		/^sms:\+12505550100\?&body=Hi%20Sam/
	);

	await page.getByLabel("Message").fill("Hi [name], nearly done.");
	await button(page, "Send email").click();
	await expect(page.getByRole("alert").filter({ hasText: "Fill in [name] first." })).toBeVisible();
	await page.getByLabel("Message").fill("Hi Sam, nearly done.");
	await button(page, "Send email").click();
	if (inBusinessHours(new Date())) {
		await expect(page.getByText(/^Sent /)).toBeVisible();
		expect(await emailsTo(page, address)).toHaveLength(1);
	} else {
		await expect(page.getByText("It goes out after 9 on the next weekday")).toBeVisible();
		expect(await emailsTo(page, address)).toEqual([]);
		await expect(preview(page)).toContainText("Hi Sam, nearly done.");
		await check(page);
		await button(page, "Don't send it yet").click();
		// His words are kept
		await expect(page.getByLabel("Message")).toHaveValue("Hi Sam, nearly done.");
	}
	await open(page, `/messages/${id}`);
	await check(page);
});

test("a check-in can be skipped or done by text", async ({ page }) => {
	const first = await suggested(page);
	await open(page, `/messages/${first.id}`);
	await button(page, "Skip it").click();
	await expect(page.getByText("Skipped. You'll be asked again in 2 weeks")).toBeVisible();
	const second = await suggested(page, "testimonial");
	await open(page, `/messages/${second.id}`);
	await heading(page, `Ask ${second.business} for a testimonial?`);
	await button(page, "I've been in touch").click();
	await expect(page.getByText(/^Sent /)).toBeVisible();
	await open(page, `/projects/${second.project}`);
	await expect(section(page, "Timeline")).toContainText("Testimonial request sent to Sam Example");
	expect(await emailsTo(page, second.address)).toEqual([]);
});

test("the wording of a template can be changed, and put back", async ({ page }, { project }) => {
	// Shared by both sizes, so each changes its own
	const label = project.name === "phone" ? "After a launch" : "Rebooking a shoot";
	await open(page, "/templates");
	await check(page);
	const panel = section(page, label);
	await panel.getByRole("button", { name: "Change the wording" }).click();
	await panel.getByLabel("Message").fill("Hi {frist}!");
	await panel.getByRole("button", { name: "Save" }).click();
	await expect(panel.getByRole("alert")).toContainText("Nothing can fill in {frist}");
	await panel.getByLabel("Message").fill("Hi {first}!");
	await panel.getByRole("button", { name: "Save" }).click();
	await expect(panel.getByText("Hi {first}!", { exact: true })).toBeVisible();
	await page.reload({ waitUntil: "networkidle" });
	await expect(panel.getByText("Hi {first}!", { exact: true })).toBeVisible();
	await panel.getByRole("button", { name: "Go back to the original" }).click();
	await expect(panel).not.toContainText("Hi {first}!");
});
