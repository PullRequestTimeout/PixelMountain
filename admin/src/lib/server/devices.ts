// Points out a sign-in from a browser Jacob hasn't used before
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deviceName } from "#lib/device.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";

export const DEVICE_COOKIE = "pm-device";
// The longest browsers allow
export const DEVICE_SECONDS = 400 * 24 * 60 * 60;

const hash = (id: string) => createHash("sha256").update(id).digest("hex");

// Returns the id to keep in the browser's cookie. A problem here never stops a sign-in, and an unknown
// browser is pointed out even if it can't be remembered
export async function recogniseDevice(
	database: SupabaseClient,
	given: string | undefined,
	agent: string,
	push: (notice: Notice) => Promise<number>
): Promise<string> {
	if (given && /^[\w-]{43}$/.test(given)) {
		const { data, error } = await database
			.from("devices")
			.update({ last_used_at: new Date().toISOString() })
			.eq("hash", hash(given))
			.select("hash");
		if (error) console.error("Couldn't check a device:", error.code);
		if (data?.length) return given;
	}
	const id = randomBytes(32).toString("base64url");
	const { error } = await database.from("devices").insert({ hash: hash(id) });
	if (error) console.error("Couldn't remember a device:", error.code);
	await announce(
		database,
		{
			key: `device:${hash(id)}`,
			client_id: null,
			title: "New sign-in",
			body: `${deviceName(agent)}. If this wasn't you, tap to sign out everywhere.`,
			url: "/account"
		},
		push
	);
	return id;
}
