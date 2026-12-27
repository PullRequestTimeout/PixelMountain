// Fetches a page of a site Jacob looks after. Only public addresses are ever contacted, wherever a
// redirect or a domain's records point, so a check can't be used to reach anything private.
import { lookup, type LookupAddress } from "node:dns";
import { request as requestHttp, type IncomingHttpHeaders } from "node:http";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import type { TLSSocket } from "node:tls";

export type Page = {
	// After any redirects
	url: string;
	status: number;
	headers: Record<string, string>;
	body: string;
	certificateExpires: string | null;
};
export type PageOptions = { redirects?: number; timeout?: number; limit?: number };
export type FetchPage = (url: string, options?: PageOptions) => Promise<Page>;

const closed = new BlockList();
for (const [address, prefix] of [
	["0.0.0.0", 8],
	["10.0.0.0", 8],
	["100.64.0.0", 10],
	["127.0.0.0", 8],
	["169.254.0.0", 16],
	["172.16.0.0", 12],
	["192.0.0.0", 24],
	["192.0.2.0", 24],
	["192.88.99.0", 24],
	["192.168.0.0", 16],
	["198.18.0.0", 15],
	["198.51.100.0", 24],
	["203.0.113.0", 24],
	["224.0.0.0", 3]
] as const)
	closed.addSubnet(address, prefix, "ipv4");
// Everything public on IPv6 is in 2000::/3
const open6 = new BlockList();
open6.addSubnet("2000::", 3, "ipv6");
for (const [address, prefix] of [
	["2001::", 23],
	["2001:db8::", 32],
	["2002::", 16],
	["3fff::", 20]
] as const)
	closed.addSubnet(address, prefix, "ipv6");

export function isPublic(address: string): boolean {
	const version = isIP(address);
	if (version === 4) return !closed.check(address, "ipv4");
	return version === 6 && open6.check(address, "ipv6") && !closed.check(address, "ipv6");
}

class Refused extends Error {
	code = "NOT_PUBLIC";
}

// Checked as the connection is made, so the address can't change in between
const publicOnly = (
	host: string,
	options: object,
	done: (problem: Error | null, address: string | LookupAddress[], family?: number) => void
) =>
	lookup(host, { all: true }, (problem, found) => {
		if (problem) return done(problem, []);
		if (!found.length || !found.every(({ address }) => isPublic(address)))
			return done(new Refused("Not a public address"), []);
		if ("all" in options && options.all) return done(null, found);
		done(null, found[0].address, found[0].family);
	});

export function checkAddress(text: string): URL {
	const url = new URL(text);
	const host = url.hostname.replace(/^\[|\]$/g, "");
	// A lookup is skipped for a plain IP address, and no client's site is one
	const wrong =
		!["http:", "https:"].includes(url.protocol) || url.port || url.username || isIP(host);
	if (wrong || !host.includes(".")) throw new Refused("Not a public address");
	return url;
}

const flat = (headers: IncomingHttpHeaders) =>
	Object.fromEntries(
		Object.entries(headers).map(([key, value]) => [key, [value].flat().join(", ")])
	);

function once(url: URL, limit: number, signal: AbortSignal): Promise<Page> {
	return new Promise((resolve, reject) => {
		const send = url.protocol === "https:" ? request : requestHttp;
		const sent = send(
			url,
			{
				lookup: publicOnly,
				// A new connection each time, so the certificate is always there to read
				agent: false,
				signal,
				headers: {
					accept: "text/html,*/*",
					"accept-encoding": "identity",
					"user-agent": "Mozilla/5.0 (compatible; SiteCheck/1.0)"
				}
			},
			(reply) => {
				const certificate = (reply.socket as TLSSocket).getPeerCertificate?.();
				const chunks: Buffer[] = [];
				let size = 0;
				const finish = () =>
					resolve({
						url: url.href,
						status: reply.statusCode ?? 0,
						headers: flat(reply.headers),
						body: Buffer.concat(chunks).subarray(0, limit).toString("utf8"),
						certificateExpires: certificate?.valid_to
							? new Date(certificate.valid_to).toISOString()
							: null
					});
				reply.on("data", (chunk: Buffer) => {
					chunks.push(chunk);
					size += chunk.length;
					if (size < limit) return;
					finish();
					sent.destroy();
				});
				reply.on("end", finish);
				reply.on("error", reject);
			}
		);
		sent.on("error", reject);
		sent.end();
	});
}

export const fetchPage: FetchPage = async (
	address,
	{ redirects = 5, timeout = 8000, limit = 1_000_000 } = {}
) => {
	const signal = AbortSignal.timeout(timeout);
	let url = checkAddress(address);
	for (let left = redirects; ; left--) {
		const page = await once(url, limit, signal);
		const { location } = page.headers;
		if (redirects === 0 || page.status < 300 || page.status > 399 || !location) return page;
		if (!left) throw Object.assign(new Error("Too many redirects"), { code: "REDIRECTS" });
		url = checkAddress(new URL(location, url).href);
	}
};

// What went wrong, in words
export function describeProblem(problem: unknown): string {
	const { code = "", name = "" } = problem as { code?: string; name?: string };
	if (name === "TimeoutError" || name === "AbortError" || code === "ABORT_ERR")
		return "It took too long to answer";
	if (code === "CERT_HAS_EXPIRED") return "Its certificate has expired";
	if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO/.test(code)) return "Its certificate isn't valid";
	if (["ENOTFOUND", "ENODATA"].includes(code)) return "Its domain doesn't point anywhere";
	if (code === "NOT_PUBLIC") return "Its domain points to an address that isn't public";
	if (code === "REDIRECTS") return "It redirects in a loop";
	return "It couldn't be reached";
}
