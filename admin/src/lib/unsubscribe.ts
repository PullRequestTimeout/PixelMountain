// The kinds of email someone can turn off. The database allows only these

export const EMAIL_KINDS = {
	reminders: "Reminders",
	questions: "New questions",
	updates: "Updates",
	follow_ups: "Follow-ups"
} as const;
export type EmailKind = keyof typeof EMAIL_KINDS;
// "all" also covers kinds added later
export type Unsubscribed = (EmailKind | "all")[];

export const KINDS = Object.keys(EMAIL_KINDS) as EmailKind[];

export const isOff = (off: Unsubscribed, kind: EmailKind) =>
	off.includes("all") || off.includes(kind);

// Like "reminders and new questions", in the middle of a sentence
export const describeKinds = (kinds: Unsubscribed, type: "conjunction" | "disjunction") =>
	kinds.includes("all")
		? "all emails"
		: new Intl.ListFormat("en-CA", { type }).format(
				KINDS.filter((k) => kinds.includes(k)).map((k) => EMAIL_KINDS[k].toLowerCase())
			);

// What a change turns off that wasn't off before
export const newlyOff = (before: Unsubscribed, after: Unsubscribed): Unsubscribed =>
	before.includes("all")
		? []
		: after.includes("all")
			? ["all"]
			: after.filter((kind) => !before.includes(kind));

// Told to the person after they save
export function whatStillArrives(off: Unsubscribed): string {
	if (off.includes("all"))
		return "You won't get any more of these emails. Jacob can still write to you himself.";
	if (!off.length) return "You'll get all of Jacob's emails.";
	const on = KINDS.filter((kind) => !off.includes(kind));
	return `You won't get ${describeKinds(off, "disjunction")}. You'll still get ${
		on.length ? describeKinds(on, "conjunction") : "anything else"
	}.`;
}
