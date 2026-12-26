import { dialable } from "#lib/phone.ts";

// Everything clients are sent: one request, one link, no lists. The tests hold these to the word limit

type Message = { name: string; count: number; url: string };

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const questions = (count: number) => `${count} quick question${count === 1 ? "" : "s"}`;
export const minutes = (count: number) => Math.max(1, Math.round(count * 0.6));
const time = (count: number) => {
	const n = minutes(count);
	return n === 1 ? "about a minute" : `about ${n} minutes`;
};

export const invite = ({ name, count, url }: Message) => ({
	subject: `${questions(count)} about your website`,
	body: `Hi ${first(name)}, I have ${questions(count)} about your website. It takes ${time(count)}, and you can skip anything you're not sure about.`,
	button: "Answer now",
	url
});

export const reminder = ({ name, count, url }: Message) => ({
	subject: `${questions(count)} left`,
	body: `Hi ${first(name)}, ${questions(count)} left. It takes ${time(count)}.`,
	button: "Finish now",
	url
});

// Opens Jacob's own Messages app with the text filled in
export const textLink = (phone: string, message: { body: string; url: string }) =>
	`sms:${dialable(phone)}?&body=${encodeURIComponent(`${message.body} ${message.url}`)}`;
