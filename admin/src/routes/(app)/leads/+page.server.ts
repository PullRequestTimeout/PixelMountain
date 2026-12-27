import type { Lead } from "#lib/leads.ts";
import { must } from "#lib/server/records.ts";
import type { PageServerLoad } from "./$types";

type Row = Pick<
	Lead,
	"id" | "business" | "name" | "stage" | "follow_up_on" | "last_reply_at" | "created_at"
>;

export const load: PageServerLoad = async ({ locals: { supabase } }) => ({
	leads: must(
		await supabase
			.from("leads")
			.select("id, business, name, stage, follow_up_on, last_reply_at, created_at")
			.order("created_at", { ascending: false })
			.overrideTypes<Row[], { merge: false }>()
	),
	now: new Date()
});
