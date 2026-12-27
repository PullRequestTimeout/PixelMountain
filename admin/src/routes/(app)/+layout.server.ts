import { loadNotifications } from "#lib/server/notifications.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends("admin:notifications");
	return {
		email: locals.user?.email ?? "",
		notifications: await loadNotifications(locals.supabase)
	};
};
