// Delivers a real encrypted notification to a local server standing in for Apple's or Google's
import { execFileSync } from "node:child_process";
import { createECDH, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { Agent, createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as webpush from "web-push";
// @ts-expect-error It has no types. web-push encrypts with it
import ece from "http_ece";
import { notify } from "../src/lib/server/push.ts";

let server: Server;
let status = 201;
let received: { body: Buffer; authorization?: string }[] = [];

beforeAll(async () => {
	const dir = mkdtempSync(join(tmpdir(), "push-"));
	const [key, cert] = [join(dir, "key.pem"), join(dir, "cert.pem")];
	const args = `req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost -keyout ${key} -out ${cert}`;
	execFileSync("openssl", args.split(" "), { stdio: "ignore" });
	server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
		const chunks: Buffer[] = [];
		for await (const chunk of req) chunks.push(chunk);
		received.push({ body: Buffer.concat(chunks), authorization: req.headers.authorization });
		res.writeHead(status).end();
	});
	rmSync(dir, { recursive: true });
	await new Promise<void>((resolve) => server.listen(0, resolve));
});
afterAll(() => server.close());

it("arrives encrypted, and forgets a device that turned notifications off", async () => {
	const device = createECDH("prime256v1");
	device.generateKeys();
	const auth = randomBytes(16);
	const removed: string[] = [];
	const { port } = server.address() as AddressInfo;
	const row = {
		id: "device",
		endpoint: `https://localhost:${port}/push`,
		keys: { p256dh: device.getPublicKey("base64url"), auth: auth.toString("base64url") }
	};
	const database = {
		from: () => ({
			select: async () => ({ data: [row], error: null }),
			delete: () => ({ eq: async (_: string, id: string) => removed.push(id) })
		})
	} as unknown as SupabaseClient;
	const agent = new Agent({ rejectUnauthorized: false });
	const notice = { title: "Still waiting on Sam?", body: "Logo", url: "/reminders/1" };
	const keys = webpush.generateVAPIDKeys();

	expect(await notify(database, keys, notice, { agent })).toBe(1);
	expect(received[0].body.includes("Sam")).toBe(false);
	expect(received[0].authorization).toContain(keys.publicKey);
	const text = ece.decrypt(received[0].body, {
		version: "aes128gcm",
		privateKey: device,
		authSecret: auth.toString("base64url")
	});
	expect(JSON.parse(text.toString())).toEqual(notice);

	status = 500;
	expect(await notify(database, keys, notice, { agent })).toBe(0);
	expect(removed).toEqual([]);
	status = 410;
	expect(await notify(database, keys, notice, { agent })).toBe(0);
	expect(removed).toEqual(["device"]);
	expect(await notify(database, null, notice, { agent })).toBe(0);
});
