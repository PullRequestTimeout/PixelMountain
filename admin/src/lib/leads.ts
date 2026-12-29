// Possible clients, and the rules for emailing them. Pure, and safe in the browser.
import { unfinished, type TemplateKey, type Words } from "#lib/templates.ts";
import { dayIn } from "#lib/time.ts";

export const LEAD_STAGES = {
	new: "New",
	contacted: "Contacted",
	talking: "Talking",
	won: "Won",
	lost: "Not going ahead"
} as const;
export type LeadStage = keyof typeof LEAD_STAGES;
export const isOpenLead = ({ stage }: { stage: LeadStage }) => stage !== "won" && stage !== "lost";

// Why Canada's anti-spam law (CASL) allows an email to them without asking first
export const BASES = {
	published: "Their address is published",
	gave: "They gave me their address",
	referral: "Someone referred me",
	asked: "They contacted me",
	client: "They've bought from me"
} as const;
export type Basis = keyof typeof BASES;

// Shown beside the choice, so he can check it really applies
export const BASIS_RULES: Record<Basis, string> = {
	published:
		"It has to be about their work. They have to have published it themselves, not a directory, and the page can't say they don't want emails like this.",
	gave: "Such as on a business card. It has to be about their work, and they can't have said no emails.",
	referral: "One email only. The person has to know you both, and the email has to name them.",
	asked: "Counts for 6 months after they got in touch.",
	client: "Counts for 2 years after they last bought something."
};

export type Lead = {
	id: string;
	business: string;
	name: string;
	email: string | null;
	phone: string | null;
	stage: LeadStage;
	basis: Basis;
	basis_on: string;
	found: string;
	referrer: string;
	message: string;
	notes: string;
	follow_up_on: string | null;
	last_reply_at: string | null;
	client_id: string | null;
	created_at: string;
};

export const leadTitle = ({ business, name }: Pick<Lead, "business" | "name">) => business || name;

const MONTHS: Partial<Record<Basis, number>> = { asked: 6, client: 24 };

// The last day an email is allowed, or null if there isn't one
export function basisEnds({ basis, basis_on }: Pick<Lead, "basis" | "basis_on">): string | null {
	const months = MONTHS[basis];
	if (!months) return null;
	const [year, month, day] = basis_on.split("-").map(Number);
	const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
	return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
		.toISOString()
		.slice(0, 10);
}

type Emailable = Pick<
	Lead,
	"email" | "stage" | "basis" | "basis_on" | "found" | "referrer" | "last_reply_at"
>;

// Why they can't be emailed from here, or null
export function outreachProblem(
	lead: Emailable,
	{ sent, blocked }: { sent: number; blocked: boolean },
	now: Date
): string | null {
	if (!lead.email) return "Add their email address first.";
	if (blocked) return "They've unsubscribed, so they can't be emailed again.";
	if (!isOpenLead(lead)) return `This lead is marked "${LEAD_STAGES[lead.stage].toLowerCase()}".`;
	if (["published", "gave"].includes(lead.basis) && !lead.found.trim())
		return "Add where their address came from first. You may have to show it one day.";
	if (lead.basis === "referral") {
		if (!lead.referrer.trim()) return "Add who referred you first. The email has to name them.";
		if (sent)
			return "The law allows one email after a referral. If they've replied or asked to hear from you, change why you can write to them.";
	}
	const ends = basisEnds(lead);
	if (ends && ends < dayIn(now))
		return lead.basis === "asked"
			? "It's been over 6 months since they got in touch, so an email isn't allowed. You can still call."
			: "It's been over 2 years since they bought something, so an email isn't allowed. You can still call.";
	return null;
}

// Why these words can't be sent yet, or null
export function wordsProblem(
	{ basis, referrer }: Pick<Lead, "basis" | "referrer">,
	words: Words
): string | null {
	const blank = unfinished(words);
	if (blank) return `Fill in ${blank} first.`;
	if (basis === "referral" && !words.body.toLowerCase().includes(referrer.trim().toLowerCase()))
		return `The email has to say that ${referrer.trim()} referred you.`;
	return null;
}

export const templateFor = (lead: Pick<Lead, "basis">, sent: number): TemplateKey =>
	sent ? "outreach_again" : `outreach_${lead.basis}`;

// After an email, he's reminded a week later if they haven't answered
export const FOLLOW_UP_DAYS = 7;
export const followUpAfter = (now: Date) =>
	dayIn(new Date(now.getTime() + FOLLOW_UP_DAYS * 86_400_000));
