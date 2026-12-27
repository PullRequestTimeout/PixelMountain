// What a contact's `email_failed` means, in words
export type EmailFailed = "bounced" | "spam" | null;

export const describeFailed = (failed: EmailFailed, name: string) =>
	failed === "spam"
		? `${name} marked an email as spam, so nothing more is sent to them. Text or call instead.`
		: failed
			? `The last email to ${name} bounced. Check the address on the client's page, then save it.`
			: null;
