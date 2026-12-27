import { Decrypter, Encrypter, armor, generateIdentity, identityToRecipient } from "age-encryption";

// Client logins, readable only by Jacob. Everything here runs in a browser: the client's encrypts,
// Jacob's decrypts. Never call it from server code, or the readable text would reach the server.

export type Credential = { username: string; password: string; note?: string };
export type VaultKey = { recipient: string; wrappedIdentity: string };

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

// 28 characters from 31, about 138 bits: too many to guess even with a copy of the wrapped key.
// Meant for a password manager, with no look-alike characters in case it's ever typed
export function generatePassphrase(): string {
	const chars: string[] = [];
	while (chars.length < 28) {
		const [byte] = crypto.getRandomValues(new Uint8Array(1));
		// Dropping the top of the range keeps every character equally likely
		if (byte < 248) chars.push(ALPHABET[byte % ALPHABET.length]);
	}
	return chars.join("").replace(/(.{4})(?=.)/g, "$1-");
}

// `identity` is the recovery copy: shown once, saved in the password manager, never sent anywhere
export async function createVaultKey(passphrase: string): Promise<VaultKey & { identity: string }> {
	const identity = await generateIdentity();
	const encrypter = new Encrypter();
	encrypter.setPassphrase(passphrase);
	return {
		identity,
		recipient: await identityToRecipient(identity),
		wrappedIdentity: armor.encode(await encrypter.encrypt(identity))
	};
}

export const isRecoveryKey = (text: string) => /^AGE-SECRET-KEY-(PQ-)?1/i.test(text);

export async function unlockVault(wrappedIdentity: string, passphrase: string): Promise<string> {
	const decrypter = new Decrypter();
	decrypter.addPassphrase(passphrase.trim());
	return decrypter.decrypt(armor.decode(wrappedIdentity), "text");
}

export async function sealCredential(recipient: string, value: Credential): Promise<string> {
	const encrypter = new Encrypter();
	encrypter.addRecipient(recipient);
	// Padded so the encrypted length doesn't give away the password's length
	return armor.encode(await encrypter.encrypt(JSON.stringify(value).padEnd(1024)));
}

export async function openCredential(identity: string, ciphertext: string): Promise<Credential> {
	const decrypter = new Decrypter();
	decrypter.addIdentity(identity);
	return JSON.parse(await decrypter.decrypt(armor.decode(ciphertext), "text"));
}
