// The list behind the bell, and sending each new one to Jacob's devices as well
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Notice } from "./push.ts";

export type Notification = {
	id: string;
	title: string;
	body: string;
	url: string;
	created_at: string;
	seen_at: string | null;
};

const SHOWN = 30;

// Every page has the bell, so a problem here is only logged
export async function loadNotifications(database: SupabaseClient): Promise<Notification[]> {
	const { data, error } = await database
		.from("notifications")
		.select("id, title, body, url, created_at, seen_at")
		.order("created_at", { ascending: false })
		.limit(SHOWN);
	if (error) console.error("Couldn't load notifications:", error.code);
	return data ?? [];
}

// Lists it once, however often it's called with the same key. Returns how many devices it reached
export async function announce(
	database: SupabaseClient,
	{ key, client_id, ...notice }: Notice & { key: string; client_id: string | null },
	push: (notice: Notice) => Promise<number>
): Promise<number> {
	const { error } = await database
		.from("notifications")
		.upsert({ key, client_id, ...notice }, { onConflict: "key", ignoreDuplicates: true });
	if (error) console.error("Couldn't list a notification:", error.code);
	// The number on the app's icon
	const unseen = (await loadNotifications(database)).filter((n) => !n.seen_at).length;
	return push({ ...notice, unseen });
}

// Either everything up to the newest one he was shown, or the ones for a page he's opened
export async function markSeen(
	database: SupabaseClient,
	which: { until: string } | { url: string }
): Promise<boolean> {
	const change = database
		.from("notifications")
		.update({ seen_at: new Date().toISOString() })
		.is("seen_at", null);
	const { error } = await ("until" in which
		? change.lte("created_at", which.until)
		: change.eq("url", which.url));
	if (error) console.error("Couldn't mark notifications as seen:", error.code);
	return !error;
}
