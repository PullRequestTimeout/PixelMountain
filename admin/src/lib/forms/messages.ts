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

export const invite = ({ name, count, url, website }: Message) => ({
	subject: `${questions(count)} ${topic(website)}`,
	body: `Hi ${first(name)}, I have ${questions(count)} ${topic(website)}. It takes ${time(count)}, and you can skip anything you're not sure about.`,
	button: "Answer now",
	url
});

export const reminder = ({ name, count, url }: Omit<Message, "website">) => ({
	subject: `${questions(count)} left`,
	body: `Hi ${first(name)}, ${questions(count)} left. It takes ${time(count)}.`,
	button: "Finish now",
	url
});

// Opens Jacob's own Messages app with the text filled in
export const textLink = (phone: string, message: { body: string; url: string }) =>
	`sms:${dialable(phone)}?&body=${encodeURIComponent(`${message.body} ${message.url}`)}`;
