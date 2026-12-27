import { beforeAll, describe, expect, it, vi } from "vitest";
import {
	createVaultKey,
	generatePassphrase,
	isRecoveryKey,
	openCredential,
	sealCredential,
	unlockVault
} from "../src/lib/vault";

vi.mock("$app/env/private", () => ({ COLLECT_LOGINS: "on" }));
const { isRecipient, isSealed } = await import("../src/lib/server/vault-store");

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

	it("makes keys the server accepts", async () => {
		expect(isRecoveryKey(key.identity)).toBe(true);
		expect(isRecoveryKey(passphrase)).toBe(false);
		expect(isRecipient(key.recipient)).toBe(true);
		expect(isRecipient(key.identity)).toBe(false);
		expect(isSealed(key.wrappedIdentity)).toBe(true);
		// The longest a client can send
		const long = { username: "é".repeat(200), password: "é".repeat(200), note: "é".repeat(300) };
		expect(isSealed(await sealCredential(key.recipient, long))).toBe(true);
		expect(isSealed(`hunter2 ${key.wrappedIdentity}`)).toBe(false);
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
