// Everything the site checks ask of the outside world, in one place so tests can stand in for it
import { Resolver } from "node:dns/promises";
import { dev } from "$app/env";
import { GITHUB_TOKEN, PAGESPEED_API_KEY, SITES_API_URL } from "$app/env/private";
import { fetchPage, type FetchPage } from "./site-fetch.ts";

export type MailRecords = { spf: string[]; dmarc: string[]; used: boolean };
export type Tools = {
	page: FetchPage;
	// A post if there's something to send
	json: <T>(url: string, send?: object) => Promise<T>;
	// Null if it isn't there, or can't be read
	lockfile: (repo: string) => Promise<unknown>;
	// Null for an address that belongs to a host, like example.netlify.app
	mail: (domain: string) => Promise<MailRecords | null>;
	speed: (url: string) => Promise<number | null>;
};

const AGENT = { "user-agent": "site-check" };
const HOSTS = /(^|\.)(netlify\.app|vercel\.app|pages\.dev|github\.io|web\.app|myshopify\.com)$/;

async function json<T>(url: string, send?: object): Promise<T> {
	const reply = await fetch(url, {
		...(send && { method: "POST", body: JSON.stringify(send) }),
		headers: { ...AGENT, "content-type": "application/json" },
		signal: AbortSignal.timeout(8000)
	});
	if (!reply.ok) throw new Error(`${new URL(url).hostname} answered ${reply.status}`);
	return reply.json();
}

async function lockfile(repo: string) {
	const reply = await fetch(`https://api.github.com/repos/${repo}/contents/package-lock.json`, {
		headers: {
			...AGENT,
			accept: "application/vnd.github.raw+json",
			...(GITHUB_TOKEN && { authorization: `Bearer ${GITHUB_TOKEN}` })
		},
		signal: AbortSignal.timeout(8000)
	});
	if (!reply.ok) {
		console.error("GitHub answered", reply.status);
		return null;
	}
	return reply.json();
}

// No records is an answer. Anything else means the lookup failed
const orNone = <T>(work: Promise<T[]>) =>
	work.catch((problem) => {
		if (["ENODATA", "ENOTFOUND"].includes(problem.code)) return [] as T[];
		throw problem;
	});

async function mail(domain: string): Promise<MailRecords | null> {
	if (HOSTS.test(domain)) return null;
	const dns = new Resolver({ timeout: 3000, tries: 2 });
	// Email belongs to the whole domain, so shop.example.com is checked at example.com
	let zone = domain;
	while (!(await orNone(dns.resolveNs(zone))).length) {
		const parent = zone.slice(zone.indexOf(".") + 1);
		if (!parent.includes(".")) {
			zone = domain;
			break;
		}
		zone = parent;
	}
	const text = async (name: string) =>
		(await orNone(dns.resolveTxt(name))).map((parts) => parts.join(""));
	const [spf, dmarc, servers] = await Promise.all([
		text(zone),
		text(`_dmarc.${zone}`),
		orNone(dns.resolveMx(zone))
	]);
	// A single "." says the domain takes no email
	return { spf, dmarc, used: servers.some((s) => s.exchange && s.exchange !== ".") };
}

// Runs Google's test on a phone-sized screen, which takes most of the time it's given
async function speed(url: string): Promise<number | null> {
	const query = new URLSearchParams({ url, strategy: "mobile", category: "performance" });
	if (PAGESPEED_API_KEY) query.set("key", PAGESPEED_API_KEY);
	const reply = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${query}`, {
		headers: AGENT,
		signal: AbortSignal.timeout(24_000)
	});
	if (!reply.ok) throw new Error(`PageSpeed answered ${reply.status}`);
	const result = await reply.json();
	const score = result?.lighthouseResult?.categories?.performance?.score;
	return typeof score === "number" ? Math.round(score * 100) : null;
}

const real: Tools = { page: fetchPage, json, lockfile, mail, speed };

// The browser tests answer all of these themselves, so nothing real is contacted
const ask =
	(what: keyof Tools) =>
	async (...given: unknown[]) => {
		const reply = await fetch(`${SITES_API_URL}/sites/${what}`, {
			method: "POST",
			body: JSON.stringify(given)
		});
		if (!reply.ok) throw Object.assign(new Error("Not found"), { code: "ENOTFOUND" });
		return reply.json();
	};
const pretend = Object.fromEntries(
	(Object.keys(real) as (keyof Tools)[]).map((what) => [what, ask(what)])
) as Tools;

export const tools: Tools = dev && SITES_API_URL ? pretend : real;
