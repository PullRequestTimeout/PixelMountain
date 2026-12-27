// The parts of the hourly check that aren't about reminders
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayIn } from "#lib/time.ts";
import { announce, isFirst } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { inBusinessHours } from "./reminders.ts";
import { deleteExpiredLogins } from "./vault-store.ts";

// Supabase's free plan has no backups, so Jacob is reminded to make one each month
export async function upkeep(
	database: SupabaseClient,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<{ failed: number }> {
	const failed = (await deleteExpiredLogins(database, now)) ? 0 : 1;
	if (!inBusinessHours(now)) return { failed };
	const key = `backup:${dayIn(now).slice(0, 7)}`;
	// Already said this month
	if (!(await isFirst(database, key))) return { failed };
	await announce(
		database,
		{
			key,
			client_id: null,
			title: "Time for a backup",
			body: "It takes one command on your Mac.",
			url: "/account#backups"
		},
		push
	);
	return { failed };
}
