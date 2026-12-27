// Notifications on Jacob's own devices. The text is encrypted for each device, so Apple's and Google's
// push services can't read it.
import type { Agent } from "node:https";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export type Notice = { title: string; body: string; url: string };
export type PushKeys = { publicKey: string; privateKey: string };

type Device = { id: string; endpoint: string; keys: { p256dh: string; auth: string } };

// A late one is still useful, but not after the weekend
const KEEP_FOR = 3 * 24 * 60 * 60;

// Returns how many devices it reached
export async function notify(
	database: SupabaseClient,
	keys: PushKeys | null,
	notice: Notice,
	// Only the tests need one
	agent?: Agent
): Promise<number> {
	if (!keys) return 0;
	const { data, error } = await database.from("push_subscriptions").select("id, endpoint, keys");
	if (error) {
		console.error("Couldn't load the devices to notify:", error.code);
		return 0;
	}
	const sent = await Promise.all(
		(data as Device[]).map(async ({ id, ...subscription }) => {
			try {
				await webpush.sendNotification(subscription, JSON.stringify(notice), {
					vapidDetails: { subject: "mailto:hello@pixelmountain.ca", ...keys },
					TTL: KEEP_FOR,
					timeout: 8000,
					agent
				});
				return true;
			} catch (problem) {
				const status = (problem as { statusCode?: number }).statusCode;
				// Turned off in the phone's or browser's own settings
				if (status === 404 || status === 410)
					await database.from("push_subscriptions").delete().eq("id", id);
				else console.error("A notification wasn't delivered:", status ?? "no reply");
				return false;
			}
		})
	);
	return sent.filter(Boolean).length;
}
