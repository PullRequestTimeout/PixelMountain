import { dialable } from "#lib/phone.ts";
import { isIntake } from "./stages.ts";
import { plainValues, visibleQuestions, type Answers, type Question } from "./types.ts";

// Everything clients are sent: one request, one link, no lists. The tests hold these to the word limit

// Where clients email files they can't share as a link
export const OFFICE_EMAIL = "hello@pixelmountain.ca";

// `website` is whether the project is one, and `business` is the client's name. `ask` is a question
// to quote, which the first form never has
type Message = {
	name: string;
	business: string;
	count: number;
	url: string;
	website: boolean;
	ask?: string;
};

export const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
export const minutes = (count: number) => Math.max(1, Math.round(count * 0.6));
const time = (count: number) => {
	const n = minutes(count);
	return n === 1 ? "about a minute" : `about ${n} minutes`;
};

// Names their business, because "your website" could be from anyone
export function work({ name, business, website }: Pick<Message, "name" | "business" | "website">) {
	if (!website) return "your project";
	const own = business.trim().replace(/^the\s+/i, "");
	if (!own || own.toLowerCase() === name.trim().toLowerCase()) return "your website";
	return /\bwebsite$/i.test(own) ? `the ${own}` : `the ${own} website`;
}
const things = (count: number) => (count === 1 ? "one thing" : `${count} things`);

export const topic = (website: boolean) => (website ? "about your website" : "for you");

export type LinkEmail = { subject: string; body: string; button: string; url: string };
// A check-in has no link: they just reply
export type ClientEmail = Omit<LinkEmail, "button" | "url"> & Partial<LinkEmail>;

// With what the footer needs: whether the project is a website, and their own unsubscribe page
// `contact` is who it's for, so a bounce can be traced back to them
export type OutgoingEmail = ClientEmail & {
	website: boolean;
	// What the footer says about it: still being made, looked after each month, or finished
	work?: "doing" | "ongoing" | "done";
	unsubscribe: string;
	contact?: string;
};

// Ends every email
export const SIGN_OFF = "Jacob\nPixel Mountain Creative";

const link = (count: number) => (count === 1 ? "See the question" : "See the questions");

export function invite({ name, count, url, ask, ...about }: Message): LinkEmail {
	const project = work({ name, ...about });
	const hi = `Hi ${first(name)}, `;
	if (count === 1)
		return {
			subject: `Next step for ${project}`,
			body: `${hi}I need one thing from you for ${project}${ask ? `: "${ask}"` : "."} You can answer online, or just reply to me.`,
			button: link(count),
			url
		};
	return {
		subject: ask ? `What's next for ${project}` : `Your details for ${project}`,
		body: ask
			? `${hi}I need your help with ${things(count)} for ${project}. The first is: "${ask}" It should take ${time(count)}, and you can skip anything you're not sure about.`
			: `${hi}I need some details from you for ${project}. It should take ${time(count)}, and you can skip anything you're not sure about. If you'd rather talk, reply and I'll call you.`,
		button: link(count),
		url
	};
}

// `started` is whether they've answered anything yet
type Reminder = Message & { started: boolean };

export function reminder({ name, count, url, ask, started, ...about }: Reminder): LinkEmail {
	const project = work({ name, ...about });
	const hi = `Hi ${first(name)}, `;
	const quote = ask ? ` ${count === 1 ? "It's" : "The first is"}: "${ask}"` : "";
	return started
		? {
				subject: `Almost done with your answers for ${project}`,
				body: `${hi}thanks for what you've sent so far for ${project}. There ${count === 1 ? "is" : "are"} just ${things(count)} left.${quote}`,
				button: "Pick up where you left off",
				url
			}
		: {
				subject: `Still need your help with ${project}`,
				body: `${hi}I still need ${things(count)} from you for ${project}.${quote} It should take ${time(count)}.`,
				button: link(count),
				url
			};
}

export function secondReminder({ name, count, url, started, ...about }: Reminder): LinkEmail {
	const project = work({ name, ...about });
	return {
		subject: `Would a call be easier for ${project}?`,
		body: `Hi ${first(name)}, I still need ${things(count)} from you for ${project}. If you'd rather talk it through, reply with a good time and I'll call you.`,
		button: started ? "Pick up where you left off" : link(count),
		url
	};
}

// The question a message quotes. A follow-up's first one that makes sense by itself
export function askToQuote(questions: Question[], answers: Answers): string | undefined {
	if (questions.length > 1 && isIntake(questions)) return;
	return visibleQuestions(questions, plainValues(answers)).find(
		(q) => !answers[q.id] && !q.when && !q.look && !["login", "confirm"].includes(q.type)
	)?.ask;
}

// Once Jacob has what he needed from a login they sent
export const changePassword = (name: string) =>
	`Hi ${first(name)}, I'm all set with the login you sent, and I've deleted my copy. Please change that password when you have a minute. Thanks!`;

// Files they said they'd email. Takes the items' keys, because their names are Jacob's own
export function filesReminder({ name, items }: { name: string; items: string[] }): LinkEmail {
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
