// Adds the secrets for the hourly check and notifications to admin/.env, unless they're there already.
// Their values are never printed. Copy them from .env to Netlify
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import * as webpush from "web-push";

const file = new URL("../.env", import.meta.url);
const text = readFileSync(file, "utf8");
const has = (name) => new RegExp(`^${name}=\\S`, "m").test(text);
const add = {};
if (!has("JOB_SECRET")) add.JOB_SECRET = randomBytes(32).toString("base64url");
// A pair: one is no use without the other
if (!has("VAPID_PUBLIC_KEY") || !has("VAPID_PRIVATE_KEY")) {
	const { publicKey, privateKey } = webpush.generateVAPIDKeys();
	Object.assign(add, { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey });
}
const lines = Object.entries(add).map(([name, value]) => `${name}=${value}\n`);
if (lines.length) appendFileSync(file, (text.endsWith("\n") ? "" : "\n") + lines.join(""));
console.log(lines.length ? `Added ${Object.keys(add).join(", ")} to .env` : "Nothing to add");
