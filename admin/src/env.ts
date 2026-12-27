import { defineEnvVars } from "@sveltejs/kit/env";
import { z } from "zod";

// None of these are public: the browser never talks to Supabase itself
export const variables = defineEnvVars({
	SUPABASE_URL: { schema: z.url(), description: "The Supabase project's base URL" },
	SUPABASE_PUBLISHABLE_KEY: {
		schema: z.string().min(1),
		description: "Used with the owner's session, so the database rules apply"
	},
	SUPABASE_SECRET_KEY: {
		schema: z.string().min(1),
		description:
			"Bypasses the database rules. Only for client form and unsubscribe links, counting sign-in tries and the hourly check"
	},
	FORM_LINK_SECRET: {
		schema: z.string().min(32),
		description:
			"Client form and unsubscribe links are made from this. Changing it means form links can't be shown again, and unsubscribe links already sent stop working"
	},
	// The rest are optional: without them, emails or notifications say they aren't set up
	RESEND_API_KEY: {
		schema: z.string().optional(),
		description: "Sends emails to clients. Only needs permission to send"
	},
	RESEND_API_URL: {
		schema: z.string().optional(),
		description: "Only for the browser tests, which use a stand-in for Resend"
	},
	RESEND_WEBHOOK_SECRET: {
		schema: z.string().optional(),
		description: "Proves that a report of a bounced email came from Resend"
	},
	MAIL_USER: {
		schema: z.string().optional(),
		description: "Jacob's own mailbox, for outreach and noticing replies. His email address"
	},
	MAIL_PASSWORD: {
		schema: z.string().optional(),
		description: "An app password for that mailbox, from Namecheap Private Email's settings"
	},
	MAIL_API_URL: {
		schema: z.string().optional(),
		description: "Only for the browser tests, which use a stand-in for the mailbox"
	},
	LEAD_SECRET: {
		schema: z.string().optional(),
		description: "Lets the public site's contact form add a lead. The same value is set there"
	},
	GITHUB_TOKEN: {
		schema: z.string().optional(),
		description:
			"Reads package-lock.json from clients' private repositories. Read-only, for their contents alone"
	},
	PAGESPEED_API_KEY: {
		schema: z.string().optional(),
		description: "Google's speed test. It works without one, but is refused more often"
	},
	SITES_API_URL: {
		schema: z.string().optional(),
		description: "Only for the browser tests, which stand in for clients' sites"
	},
	COLLECT_LOGINS: {
		schema: z.string().optional(),
		description:
			'"on" lets clients be asked for logins. Leave it out until the vault has had an independent review'
	},
	JOB_SECRET: {
		schema: z.string().optional(),
		description: "Lets Netlify's hourly function run the hourly check"
	},
	VAPID_PUBLIC_KEY: {
		schema: z.string().optional(),
		description: "Notifications. Changing the pair means turning them on again on each device"
	},
	VAPID_PRIVATE_KEY: { schema: z.string().optional(), description: "The other half of the pair" }
});
