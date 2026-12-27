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

// True the first time it's called with this key, for things to do once. False if it can't tell
export async function isFirst(database: SupabaseClient, key: string): Promise<boolean> {
	const { error } = await database.from("jobs").insert({ key });
	if (error && error.code !== "23505") console.error("Couldn't record a job:", error.code);
	return !error;
}

// Takes them off the list for good: one, or everything up to the newest one he was shown
export async function clearNotifications(
	database: SupabaseClient,
	which: { until: string } | { id: string }
): Promise<boolean> {
	const found = database.from("notifications").select("id, key, url");
	const { data, error } = await ("until" in which
		? found.lte("created_at", which.until)
		: found.eq("id", which.id));
	if (error) {
		console.error("Couldn't find notifications to clear:", error.code);
		return false;
	}
	// A reminder that reached no device is tried again every hour, which would list it again. This is how
	// the hourly check knows he's been asked. It still shows on Today
	const asked = data.filter((n) => n.url.startsWith("/reminders/")).map(({ key }) => ({ key }));
	if (asked.length) {
		const { error: problem } = await database
			.from("jobs")
			.upsert(asked, { onConflict: "key", ignoreDuplicates: true });
		if (problem) {
			console.error("Couldn't record cleared reminders:", problem.code);
			return false;
		}
	}
	const change = database.from("notifications").delete();
	const { error: kept } = await ("until" in which
		? change.lte("created_at", which.until)
		: change.eq("id", which.id));
	if (kept) console.error("Couldn't clear notifications:", kept.code);
	return !kept;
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
