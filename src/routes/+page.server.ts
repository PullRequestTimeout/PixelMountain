import type { Actions } from "./$types";
import { Resend } from "resend";
import { fail, redirect } from "@sveltejs/kit";
import { escapeHtml } from "$lib/utils/escapeHtml";
import { dev } from "$app/environment";
import { packages, topics } from "$lib/content/contact";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The contact panel posts here from every page ("/?/contact")
export const actions = {
	contact: async (event) => {
		const data = await event.request.formData();
		// Without JavaScript the panel is a plain form post, so success redirects instead of returning
		const enhanced = event.request.headers.get("x-sveltekit-action") === "true";

		// Honeypot filled in, so likely a bot: pretend it worked without sending
		if (data.get("contact_url_2")) {
			if (!enhanced) throw redirect(303, "/?contact=sent");
			return { contact: { sent: true } };
		}

		// Raw values are returned on failure so the form can be refilled
		const values = {
			name: String(data.get("name") ?? "").trim(),
			email: String(data.get("email") ?? "").trim(),
			message: String(data.get("message") ?? "").trim(),
			topic: String(data.get("topic") ?? ""),
			package: String(data.get("package") ?? ""),
			page: String(data.get("page") ?? "")
		};
		if (!(values.topic in topics)) values.topic = "";
		if (!(values.package in packages)) values.package = "";

		const errors: Record<string, string> = {};
		if (!values.name) errors.name = "Please add your name.";
		if (!EMAIL_PATTERN.test(values.email)) errors.email = "Please add a valid email address.";
		if (!values.message) errors.message = "Please add a message.";
		if (Object.keys(errors).length) {
			return fail(400, { contact: { errors, values } });
		}

		const name = escapeHtml(values.name);
		const email = escapeHtml(values.email);
		const message = escapeHtml(values.message);
		const topicName = values.topic ? topics[values.topic as keyof typeof topics] : "";
		const packageName = values.package ? packages[values.package as keyof typeof packages] : "";
		// Name goes in a header, not HTML, so just strip line breaks
		const subjectName = values.name.replace(/[\r\n]+/g, " ");

		// Awaited so the serverless function isn't frozen before the email goes out
		const resend = new Resend(import.meta.env.VITE_RESEND_EMAIL_API_KEY);
		try {
			const { error } = await resend.emails.send({
				from: "Pixel Mountain Creative <hello@pixelmountain.ca>",
				to: ["hello@pixelmountain.ca"],
				replyTo: values.email,
				subject: `Pixel Mountain Contact Form: ${subjectName}`,
				html: `<strong>New Contact Form Submission:</strong><br><br><strong>Name:</strong><p>${name}</p><br><strong>Email:</strong><p>${email}</p><br><strong>Help with:</strong><p>${escapeHtml(topicName || "Not specified")}</p><br><strong>Package:</strong><p>${escapeHtml(packageName || "None")}</p><br><strong>Message:</strong><br><p>${message}</p><br><strong>Sent from:</strong><p>${escapeHtml(values.page || "/")}</p>`
			});
			if (error) throw error;
		} catch (error) {
			console.error({ error });
			return fail(500, { contact: { failed: true, values } });
		}

		// Track the submission in Plausible via its Events API, so honeypot hits aren't counted.
		// Visitor's user agent and IP are forwarded so Plausible attributes it to them.
		// Awaited so the serverless function isn't frozen before the request goes out.
		if (!dev) {
			await fetch("https://plausible.io/api/event", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"User-Agent": event.request.headers.get("user-agent") ?? "",
					"X-Forwarded-For": event.getClientAddress()
				},
				body: JSON.stringify({
					name: "Form Submission",
					url: event.url.origin + (values.page || "/"),
					domain: "pixelmountain.ca",
					referrer: event.request.headers.get("referer") ?? undefined
				})
			}).catch((error) => console.error({ error }));
		}

		if (!enhanced) throw redirect(303, "/?contact=sent");
		return { contact: { sent: true } };
	}
} satisfies Actions;
