// Jacob's own mailbox, where clients' replies arrive. Its headers show who's been in touch. What's inside
// an email is never read, and nothing is sent from it.
import { ImapFlow } from "imapflow";

type Server = { host: string; port: number; secure: boolean };
export type Account = { user: string; password: string; imap: Server };

export const accountFor = (user: string, password: string): Account => ({
	user,
	password,
	imap: { host: "mail.privateemail.com", port: 993, secure: true }
});

const connect = ({ imap, user, password }: Account) =>
	new ImapFlow({
		...imap,
		auth: { user, pass: password },
		logger: false,
		// Only the tests' server has no encryption
		doSTARTTLS: imap.secure ? undefined : false,
		connectionTimeout: 8000,
		greetingTimeout: 8000,
		socketTimeout: 15_000
	});

async function withMailbox<T>(account: Account, work: (client: ImapFlow) => Promise<T>) {
	const client = connect(account);
	// Without a listener, a dropped connection would end the whole server
	client.on("error", () => {});
	await client.connect();
	try {
		return await work(client);
	} finally {
		await client.logout().catch(() => client.close());
	}
}

const sentFolder = async (client: ImapFlow) =>
	(await client.list()).find((folder) => folder.specialUse === "\\Sent")?.path;

// Who wrote, or who he wrote to, and when
export type Header = { sent: boolean; people: string[]; at: Date };

// Out-of-office replies and newsletters aren't someone getting in touch
const isAutomatic = (headers: Buffer | undefined) => {
	const text = headers?.toString("utf8") ?? "";
	const auto = text.match(/^auto-submitted:\s*(\S+)/im)?.[1].toLowerCase();
	return (
		(!!auto && auto !== "no") || /^(precedence:\s*(bulk|list|auto_reply)|x-autoreply:)/im.test(text)
	);
};

// A busy week. Older ones have been seen by earlier checks
const MOST = 1000;

export const readHeaders = (account: Account, since: Date): Promise<Header[]> =>
	withMailbox(account, async (client) => {
		const found: Header[] = [];
		for (const path of ["INBOX", await sentFolder(client)]) {
			if (!path) continue;
			const sent = path !== "INBOX";
			// Read-only, so nothing is marked as read
			const lock = await client.getMailboxLock(path, { readOnly: true });
			try {
				const ids = await client.search({ since }, { uid: true });
				if (!ids || !ids.length) continue;
				const wanted = client.fetch(
					ids.slice(-MOST),
					{ envelope: true, headers: ["auto-submitted", "precedence", "x-autoreply"] },
					{ uid: true }
				);
				for await (const { envelope, headers } of wanted) {
					if (!envelope?.date || (!sent && isAutomatic(headers))) continue;
					const people = sent ? [...(envelope.to ?? []), ...(envelope.cc ?? [])] : envelope.from;
					found.push({
						sent,
						people: (people ?? []).flatMap((p) => p.address?.toLowerCase() ?? []),
						at: new Date(envelope.date)
					});
				}
			} finally {
				lock.release();
			}
		}
		return found;
	});
