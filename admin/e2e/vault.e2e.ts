import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const FAKE = "http://localhost:5199";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const section = (page: Page, name: string) => page.getByRole("region", { name });
const heading = (page: Page, name: string) =>
	expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();

async function check(page: Page) {
	await page.evaluate(() =>
		Promise.allSettled(
			document
				.getAnimations()
				.filter((a) => a.effect?.getTiming().iterations !== Infinity)
				.map((a) => a.finished)
		)
	);
	const axe = new AxeBuilder({ page }).exclude("[data-sonner-toaster]");
	expect((await axe.analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
	).toBeLessThanOrEqual(0);
}

const LOGIN = { username: "sam-made-up", password: "Made-up-Pa55word!", note: "PIN 73915" };
const NEWER = "Another-made-up-0ne";

test("a client's login goes from their browser to Jacob's, and nobody between can read it", async ({
	page,
	browser
}, info) => {
	test.setTimeout(120_000);
	// Everything either browser sends, and anything the pages complain about
	const requests: string[] = [];
	const problems: string[] = [];
	const watch = (p: Page) => {
		p.on("request", (r) => requests.push(`${r.url()} ${r.postData() ?? ""}`));
		p.on("console", (m) => /Content Security/.test(m.text()) && problems.push(m.text()));
		p.on("pageerror", (e) => problems.push(e.message));
	};
	watch(page);
	const email = `earlier-${randomUUID()}@example.com`;
	await page.goto("/sign-in", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password", { exact: true }).fill("right password");
	await button(page, "Continue").click();
	await page.getByLabel("6-digit code").fill("123456");
	await heading(page, "Today");

	// A project with something to ask for
	const business = `Locked Bakery ${randomUUID().slice(0, 8)}`;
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
	const project = page.url();
	await page.waitForLoadState("networkidle");
	await page.getByText("Add something", { exact: true }).click();
	await page.getByRole("checkbox", { name: "Domain or hosting access" }).check();
	await button(page, "Add these").click();
	const forms = section(page, "Client forms");
	await forms.getByRole("checkbox", { name: "Domain or hosting access" }).check();
	const answer = forms.getByLabel("They answer with");
	await expect(answer).toHaveValue("task");
	// Not offered until there's a key to encrypt with
	await expect(answer.getByRole("option", { name: /login/ })).toHaveCount(0);

	// The vault asks for a newer code than sign-in does
	page.on("dialog", (dialog) => dialog.accept());
	await page.goto("/vault", { waitUntil: "networkidle" });
	await expect(button(page, "Set up the vault")).toBeHidden();
	const refused = await page.request.post("/api/vault", { data: { do: "open", id: randomUUID() } });
	expect(refused.status()).toBe(403);
	await check(page);
	await page.getByLabel("6-digit code").fill("123456");
	await button(page, "Set up the vault").click();
	const secrets = page.locator("code");
	await expect(secrets).toHaveCount(2);
	const [passphrase, recovery] = await secrets.allTextContents();
	expect(passphrase).toMatch(/^([a-z2-9]{4}-){6}[a-z2-9]{4}$/);
	await check(page);
	await page.screenshot({ path: info.outputPath("setup.png"), fullPage: true });
	const pasted = page.getByLabel("Paste the passphrase");
	await pasted.fill("not-it");
	await button(page, "Finish").click();
	await expect(page.getByText("That isn't the passphrase above.")).toBeVisible();
	await pasted.fill(passphrase);
	await button(page, "Finish").click();
	await expect(page.getByText("Nothing in the vault.")).toBeVisible();

	const ask = async () => {
		await page.goto(project, { waitUntil: "networkidle" });
		await forms.getByRole("checkbox", { name: "Domain or hosting access" }).check();
		await forms.getByLabel("Your question").fill("What's your domain login?");
		await answer.selectOption("login");
		await check(page);
		await button(page, "Make this form link").click();
		// Newest first
		const link = page.getByRole("link", { name: "Text it" }).first();
		return decodeURIComponent((await link.getAttribute("href"))!).match(/http\S+$/)![0];
	};
	const link = await ask();
	const client = await (
		await browser.newContext({ viewport: { width: 360, height: 740 } })
	).newPage();
	watch(client);
	await client.emulateMedia({ reducedMotion: "reduce" });
	await client.goto(link, { waitUntil: "networkidle" });
	await button(client, "Start").click();
	await heading(client, "What's your domain login?");
	await expect(button(client, "Send")).toBeDisabled();
	await client.getByLabel("Username or email").fill(LOGIN.username);
	await client.getByLabel("Password", { exact: true }).fill(LOGIN.password);
	await client.getByLabel(/^Anything else/).fill(LOGIN.note);
	await check(client);
	await client.screenshot({ path: info.outputPath("client.png") });
	// It can't be saved the way other answers are, or sent without being encrypted
	const { form_requests } = await (await page.request.get(`${FAKE}/test/dump`)).json();
	const question = form_requests
		.flatMap((f: { questions: { id: string; ask: string }[] }) => f.questions)
		.find((q: { ask: string }) => q.ask === "What's your domain login?").id;
	const plain = await client.request.post(link, {
		data: { do: "save", question, value: LOGIN.password, skipped: false }
	});
	expect(await plain.text()).toContain("doesn't look right");
	expect(plain.status()).toBe(400);
	const unsealed = await client.request.post(link, {
		data: { do: "login", question, sealed: LOGIN.password }
	});
	expect(await unsealed.text()).toContain("can't be saved");
	expect(unsealed.status()).toBe(400);
	await button(client, "Send").click();
	await heading(client, "Thank you, that's everything");
	expect(await client.content()).not.toContain(LOGIN.password);
	// Their link never shows it again
	expect(await (await client.request.get(link)).text()).not.toContain("BEGIN AGE");

	await page.goto(project, { waitUntil: "networkidle" });
	await expect(forms).toContainText("Sent to the vault");
	await expect(page.getByLabel("Status of Domain or hosting access")).toHaveValue("received");
	const brief = await (await page.request.get(`${new URL(project).pathname}/brief`)).text();
	expect(brief).not.toMatch(/vault|BEGIN AGE|domain login/i);

	await page.getByRole("link", { name: "Open the vault" }).click();
	await heading(page, "Vault");
	const list = section(page, "Logins");
	await expect(list).toContainText(`${business}, Website`);
	await expect(list).toContainText("Sent by Sam Example");
	expect(await page.content()).not.toContain("BEGIN AGE");
	const open = page.getByRole("button", { name: /^Open/ });
	await open.click();
	const phrase = page.getByLabel(/^Vault passphrase/);
	await expect(phrase).toBeFocused();
	await phrase.fill("wrong");
	await button(page, "Unlock").click();
	await expect(list.getByRole("alert")).toHaveText("That isn't the right passphrase.");
	await phrase.fill(passphrase);
	await button(page, "Unlock").click();
	for (const value of Object.values(LOGIN)) await expect(list).toContainText(value);
	await check(page);
	await page.screenshot({ path: info.outputPath("open.png"), fullPage: true });
	await button(page, "Lock now").click();
	await expect(list).not.toContainText(LOGIN.password);

	// The recovery key works too, and it locks by itself
	await page.clock.install();
	await open.click();
	await phrase.fill(recovery);
	await button(page, "Unlock").click();
	await expect(list).toContainText(LOGIN.password);
	await page.clock.runFor(4 * 60 * 1000);
	await expect(list).toContainText(LOGIN.password);
	await page.clock.runFor(61 * 1000);
	await expect(list).not.toContainText(LOGIN.password);
	await expect(button(page, "Lock now")).toBeHidden();

	// Each time was recorded and pointed out
	await page.goto("/account", { waitUntil: "networkidle" });
	await expect(page.getByText(/^Login opened: What's your domain login\?/)).toHaveCount(2);
	await page.getByRole("button", { name: /^Notifications/ }).click();
	await expect(page.getByText("A client's login was opened").first()).toBeAttached();

	// Nothing readable was sent or stored, apart from what each person typed into their own page
	const dump = await (await page.request.get(`${FAKE}/test/dump`)).text();
	expect(dump).toContain("BEGIN AGE ENCRYPTED FILE");
	const readable = (secret: string) => [
		secret,
		encodeURIComponent(secret),
		Buffer.from(secret).toString("base64").replace(/=+$/, "")
	];
	for (const secret of [...Object.values(LOGIN), passphrase, recovery])
		for (const form of readable(secret)) {
			expect(dump).not.toContain(form);
			expect(requests.filter((r) => r.includes(form))).toEqual([]);
		}
	expect(problems).toEqual([]);

	// Deleting it leads to asking them to change the password
	await page.goto("/vault", { waitUntil: "networkidle" });
	await page.getByRole("button", { name: /^I'm done with it/ }).click();
	await button(page, "Delete it").click();
	await expect(page.getByText("Now ask Sam Example to change the password.")).toBeVisible();
	const text = await page.getByRole("link", { name: "Text it" }).getAttribute("href");
	expect(decodeURIComponent(text!)).toContain("Please change that password");
	await expect(page.getByText("Nothing in the vault.")).toBeVisible();
	await check(page);

	// One that's sent twice is replaced, then the vault is deleted with it
	await page.goto(project, { waitUntil: "networkidle" });
	await page.getByLabel("Status of Domain or hosting access").selectOption("needed");
	await page.getByLabel("Waiting on for Domain or hosting access").selectOption("client");
	await expect(forms.getByRole("checkbox", { name: "Domain or hosting access" })).toBeVisible();
	const again = await ask();
	await client.goto(again, { waitUntil: "networkidle" });
	const send = async (value: string) => {
		await client.getByLabel("Username or email").fill("sam");
		await client.getByLabel("Password", { exact: true }).fill(value);
		await button(client, "Send").click();
	};
	// Holds back the finish, so it can be sent a second time
	let hold = true;
	await client.route("**/f/*", (route) =>
		hold && route.request().postData()?.includes('"finish"') ? route.abort() : route.continue()
	);
	await button(client, "Start").click();
	await send("First-try");
	await expect(client.getByText("That didn't save.")).toBeVisible();
	hold = false;
	await send(NEWER);
	await heading(client, "Thank you, that's everything");
	await page.goto("/vault", { waitUntil: "networkidle" });
	await expect(list.getByRole("heading", { level: 3 })).toHaveCount(1);
	await open.click();
	await phrase.fill(passphrase);
	await button(page, "Unlock").click();
	await expect(list).toContainText(NEWER);

	await button(page, "Delete the vault").first().click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete the vault" }).click();
	await expect(button(page, "Set up the vault")).toBeVisible();
	const after = await (await page.request.get(`${FAKE}/test/dump`)).json();
	expect([after.credentials, after.vault_key]).toEqual([[], []]);
	await client.context().close();
});
