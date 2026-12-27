import { dialable } from "#lib/phone.ts";

// Everything clients are sent: one request, one link, no lists. The tests hold these to the word limit

// Where clients email files they can't share as a link
export const OFFICE_EMAIL = "hello@pixelmountain.ca";

// `website` is whether the project is one
type Message = { name: string; count: number; url: string; website: boolean };

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const questions = (count: number) => `${count} quick question${count === 1 ? "" : "s"}`;
export const minutes = (count: number) => Math.max(1, Math.round(count * 0.6));
const time = (count: number) => {
	const n = minutes(count);
	return n === 1 ? "about a minute" : `about ${n} minutes`;
};

export const topic = (website: boolean) => (website ? "about your website" : "for you");

export type ClientEmail = { subject: string; body: string; button: string; url: string };

// With what the footer needs: whether the project is a website, and their own unsubscribe page
// `contact` is who it's for, so a bounce can be traced back to them
export type OutgoingEmail = ClientEmail & {
	website: boolean;
	unsubscribe: string;
	contact?: string;
};

// Ends every email
export const SIGN_OFF = "Jacob\nPixel Mountain Creative";

export const invite = ({ name, count, url, website }: Message): ClientEmail => ({
	subject: `${questions(count)} ${topic(website)}`,
	body: `Hi ${first(name)}, I have ${questions(count)} ${topic(website)}. It takes ${time(count)}, and you can skip anything you're not sure about.`,
	button: "Answer now",
	url
});

// `started` is whether they've answered anything yet
type Reminder = Message & { started: boolean };

export const reminder = ({ name, count, url, website, started }: Reminder): ClientEmail =>
	started
		? {
				subject: `${questions(count)} left`,
				body: `Hi ${first(name)}, ${questions(count)} left. It takes ${time(count)}.`,
				button: "Finish now",
				url
			}
		: {
				subject: `${questions(count)} ${topic(website)}`,
				body: `Hi ${first(name)}, I still have ${questions(count)} for you. It takes ${time(count)}.`,
				button: "Answer now",
				url
			};

export const secondReminder = ({ name, count, url, started }: Reminder): ClientEmail => ({
	subject: "Would a call be easier?",
	body: `Hi ${first(name)}, there ${count === 1 ? "is" : "are"} ${questions(count)} left. If you'd rather talk it through, reply with a good time and I'll call you.`,
	button: started ? "Finish now" : "Answer now",
	url
});

// Once Jacob has what he needed from a login they sent
export const changePassword = (name: string) =>
	`Hi ${first(name)}, I'm all set with the login you sent, and I've deleted my copy. Please change that password when you have a minute. Thanks!`;

// Files they said they'd email. Takes the items' keys, because their names are Jacob's own
export function filesReminder({ name, items }: { name: string; items: string[] }): ClientEmail {
	const kinds = new Set(items.map((key) => (["logo", "photos"].includes(key) ? key : "files")));
	const files = new Intl.ListFormat("en-GB").format(
		["logo", "photos", "files"].filter((kind) => kinds.has(kind))
	);
	return {
		subject: `Your ${files}`,
		body: `Hi ${first(name)}, when you have a moment, could you send your ${files}? Just reply to this email and attach ${files === "logo" ? "it" : "them"}.`,
		button: "Reply with files",
		url: `mailto:${OFFICE_EMAIL}?subject=${encodeURIComponent(`Your ${files}`)}`
	};
}

// Opens Jacob's own Messages app with the text filled in
export const textLink = (phone: string, message: { body: string; url?: string }) =>
	`sms:${dialable(phone)}?&body=${encodeURIComponent(
		[message.body, message.url].filter(Boolean).join(" ")
	)}`;
