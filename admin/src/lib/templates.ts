// The words each kind of email starts with. Jacob can change these in the admin, and each email before
// it's sent. Pure, and safe in the browser.
import { first, work } from "#lib/forms/messages.ts";
import { isWebsite } from "#lib/projects.ts";

export type Words = { subject: string; body: string };
type Template = Words & {
	label: string;
	// When it's used
	about: string;
};

export const TEMPLATES = {
	check_in: {
		label: "Check-in",
		about: "Every 2 weeks while a website is being built or reviewed",
		subject: "How {project} is coming along",
		body: "Hi {first}, I'm still working on {project} and wanted to keep you posted. There's nothing you need to do right now. If you have a question, or something has changed on your end, just reply."
	},
	check_in_waiting: {
		label: "Check-in, waiting on them",
		about: "The same, while something is still to come from them",
		subject: "Can I help with your part of {project}?",
		body: "Hi {first}, I'm still working on {project}, and I need a few things from you to finish it. If it's easier to talk them through, reply with a good time and I'll call you."
	},
	launched: {
		label: "After a launch",
		about: "2 weeks after a website goes live",
		subject: "How is {project} working for you?",
		body: "Hi {first}, {project} has been live for a couple of weeks. How is it working for you? If anything looks off, or there's something you'd like changed, just reply."
	},
	testimonial: {
		label: "Asking for a testimonial",
		about: "About 6 weeks after a project is finished",
		subject: "Would you write a few words about {project}?",
		body: "Hi {first}, now that we've finished {project}, would you write a sentence or two about working with me? I'd like to put it on my website with your name. And if you know someone who needs similar work, feel free to pass on mine."
	},
	rebook: {
		label: "Rebooking a shoot",
		about: "11 months after a shoot",
		subject: "New photos this year?",
		body: "Hi {first}, it's been almost a year since I took photos for {business}. If you have an event coming up, or need something new, reply with a date and I'll see if I'm free."
	},
	report: {
		label: "Monthly report",
		about: "At the start of each month, for websites you look after",
		subject: "{project} in {month}",
		body: "Hi {first}, here's how {project} did in {month}. {results} If there's anything you'd like changed, just reply."
	},
	outreach_published: {
		label: "Address published",
		about: "A business that hasn't heard from you before",
		subject: "The website for {business}",
		body: "Hi {first},\n\nI'm Jacob. I build websites and take photos for businesses in the West Kootenays.\n\nI had a look at the website for {business}, and [say what you noticed, and what you'd change].\n\nWould you like me to send you a couple of ideas?"
	},
	outreach_gave: {
		label: "They gave you their address",
		about: "Someone you've met",
		subject: "Good to meet you",
		body: "Hi {first},\n\nIt was good to meet you [say where]. You mentioned [what they need], and I'd be glad to help.\n\nWould you like to set up a short call?"
	},
	outreach_referral: {
		label: "Referral",
		about:
			"Someone who was suggested to you. The law allows one email, and it has to say who referred you",
		subject: "{referrer} suggested I write to you",
		body: "Hi {first},\n\nI'm writing because {referrer} referred me to you. I'm Jacob, and I build websites and take photos for businesses in the West Kootenays.\n\nIf you're thinking about [a new website or photos], I'd be glad to help. Would you like to talk?"
	},
	outreach_asked: {
		label: "They contacted you",
		about: "Someone who wrote or called first",
		subject: "Your message to Pixel Mountain",
		body: "Hi {first},\n\nThanks for getting in touch. [Answer what they asked.]\n\nWould you like to set up a short call to go over it?"
	},
	outreach_client: {
		label: "Past client",
		about: "Someone who bought from you in the last 2 years",
		subject: "Anything I can help with?",
		body: "Hi {first},\n\nIt's been a while since we worked together. [Say what made you think of them.]\n\nIs there anything you'd like help with this year?"
	},
	outreach_again: {
		label: "Following up",
		about: "The second email, when the first wasn't answered",
		subject: "Following up",
		body: "Hi {first},\n\nI wrote to you recently about [what it was about]. Is it something you'd like to talk about?\n\nIf not, that's no problem."
	}
} satisfies Record<string, Template>;
export type TemplateKey = keyof typeof TEMPLATES;
export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];

// In place of the ones in brackets, when a template is used
export const BLANKS = {
	first: "Their first name",
	business: "Their business",
	project: 'Such as "the Test Bakery website"',
	referrer: "Who referred you",
	month: "The month a report is for",
	results: "What a report found"
} as const;

export type Facts = {
	name: string;
	business: string;
	package?: string | null;
	referrer?: string;
	// In place of the project's usual name, for a client with several websites
	project?: string;
	month?: string;
	results?: string;
};

const PHOTOS = ["weddings", "website-photos"];
export const isShoot = (chosen: string | null) => !!chosen && PHOTOS.includes(chosen);

export function fill(words: Words, facts: Facts) {
	const { name, business, package: chosen = null, referrer, month, results } = facts;
	const values: Record<string, string> = {
		first: first(name),
		business: business.trim() || "your business",
		project:
			facts.project ??
			(isShoot(chosen) ? "your photos" : work({ name, business, website: isWebsite(chosen) })),
		referrer: referrer?.trim() || "[who referred you]",
		...(month && { month }),
		...(results && { results })
	};
	const put = (text: string) => text.replace(/\{(\w+)\}/g, (blank, key) => values[key] ?? blank);
	// A subject can start with one, such as "the Test Bakery website"
	const subject = put(words.subject);
	return { subject: subject[0].toUpperCase() + subject.slice(1), body: put(words.body) };
}

// Something still in brackets, which has to be written before it's sent
export const unfinished = ({ subject, body }: Words): string | null =>
	`${subject}\n${body}`.match(/\[[^\]\n]+\]|\{\w+\}/)?.[0] ?? null;

// A name in brackets that nothing would fill in
export const unknownBlank = ({ subject, body }: Words): string | null =>
	[...`${subject}\n${body}`.matchAll(/\{(\w*)\}/g)].find(([, key]) => !(key in BLANKS))?.[0] ??
	null;
