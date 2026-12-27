// Emails that didn't arrive. Resend reports them to /api/webhooks/resend
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";

const Report = z.object({
	type: z.string(),
	data: z.object({
		to: z.array(z.string()),
		bounce: z.object({ type: z.string() }).partial().optional(),
		// Which contact it went to. Emails from the public site don't have one
		tags: z.object({ contact: z.uuid() })
	})
});

function reasonFor({ type, data }: z.infer<typeof Report>) {
	if (type === "email.complained") return "spam";
	if (type === "email.suppressed") return "bounced";
	// A full mailbox or similar, which may work next time
	return type === "email.bounced" && data.bounce?.type !== "Temporary" ? "bounced" : null;
}

// Safe to run twice: `id` is the same when Resend sends a report again. Returns false to have it resent
export async function recordBounce(
	database: SupabaseClient,
	id: string,
	sent: unknown,
	push: (notice: Notice) => Promise<number>
): Promise<boolean> {
	const { data: report } = Report.safeParse(sent);
	const reason = report && reasonFor(report);
	if (!reason) return true;
	const { data: contact, error } = await database
		.from("contacts")
		.select("id, name, email, client_id")
		.eq("id", report.data.tags.contact)
		.maybeSingle();
	if (error) {
		console.error("Couldn't load a contact whose email bounced:", error.code);
		return false;
	}
	// Removed, or their address has been changed since
	const reached = report.data.to.some((to) => to.toLowerCase() === contact?.email?.toLowerCase());
	if (!contact || !reached) return true;
	const { error: unsaved } = await database
		.from("contacts")
		.update({ email_failed: reason })
		.eq("id", contact.id);
	if (unsaved) {
		console.error("Couldn't record a bounced email:", unsaved.code);
		return false;
	}
	await announce(
		database,
		{
			key: `bounce:${id}`,
			client_id: contact.client_id,
			title:
				reason === "spam"
					? `${contact.name} marked your email as spam`
					: `Your email to ${contact.name} bounced`,
			body: reason === "spam" ? "Try a text or a call." : "Check their address, or text them.",
			url: `/clients/${contact.client_id}`
		},
		push
	);
	return true;
}
