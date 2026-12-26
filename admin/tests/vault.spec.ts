import { beforeAll, describe, expect, it } from "vitest";
import {
	createVaultKey,
	generatePassphrase,
	openCredential,
	sealCredential,
	unlockVault
} from "../src/lib/vault";

const login = { username: "sam@example.com", password: "made-up-Pa55word" };
let passphrase: string;
let key: Awaited<ReturnType<typeof createVaultKey>>;

beforeAll(async () => {
	passphrase = generatePassphrase();
	key = await createVaultKey(passphrase);
});

describe("credentials vault", () => {
	it("makes long passphrases that don't repeat", () => {
		expect(passphrase).toMatch(/^([a-z2-9]{4}-){6}[a-z2-9]{4}$/);
		expect(generatePassphrase()).not.toBe(passphrase);
	});

	it("lets Jacob read what a client sent", async () => {
		const sealed = await sealCredential(key.recipient, login);
		const identity = await unlockVault(key.wrappedIdentity, passphrase);
		expect(await openCredential(identity, sealed)).toEqual(login);
	});

	it("opens with the recovery copy if the passphrase is lost", async () => {
		const sealed = await sealCredential(key.recipient, login);
		expect(await openCredential(key.identity, sealed)).toEqual(login);
	});

	it("refuses the wrong passphrase", async () => {
		await expect(unlockVault(key.wrappedIdentity, generatePassphrase())).rejects.toThrow();
	});

	it("refuses another key, and anything altered", async () => {
		const sealed = await sealCredential(key.recipient, login);
		const other = await createVaultKey(generatePassphrase());
		await expect(openCredential(other.identity, sealed)).rejects.toThrow();
		const lines = sealed.split("\n");
		const i = lines.length - 4;
		lines[i] = (lines[i][0] === "A" ? "B" : "A") + lines[i].slice(1);
		await expect(openCredential(key.identity, lines.join("\n"))).rejects.toThrow();
	});

	it("stores nothing readable, and hides the password's length", async () => {
		const sealed = await sealCredential(key.recipient, login);
		const stored = JSON.stringify([key.recipient, key.wrappedIdentity, sealed]);
		for (const secret of [login.username, login.password, passphrase, key.identity]) {
			expect(stored).not.toContain(secret);
			expect(stored).not.toContain(btoa(secret).replace(/=+$/, ""));
		}
		const longer = await sealCredential(key.recipient, { ...login, password: "x".repeat(60) });
		expect(longer.length).toBe(sealed.length);
	});
});
