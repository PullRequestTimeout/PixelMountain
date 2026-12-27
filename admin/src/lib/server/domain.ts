// Looks up who a domain is registered with and where it's hosted, from public records only.
import { resolve4, resolveMx, resolveNs } from "node:dns/promises";
import type { DomainRecord } from "#lib/projects.ts";

// The part of each company's server names that gives it away
const DNS: [RegExp, string][] = [
	[/cloudflare\.com$/, "Cloudflare"],
	[/domaincontrol\.com$/, "GoDaddy"],
	[/registrar-servers\.com$/, "Namecheap"],
	[/nsone\.net$/, "NS1, which Netlify uses"],
	[/squarespacedns\.com$/, "Squarespace"],
	[/wixdns\.net$/, "Wix"],
	[/googledomains\.com$/, "Squarespace (was Google Domains)"],
	[/awsdns/, "Amazon"],
	[/vercel-dns\.com$/, "Vercel"],
	[/wordpress\.com$/, "WordPress.com"],
	[/bluehost\.com$/, "Bluehost"],
	[/dreamhost\.com$/, "DreamHost"],
	[/siteground/, "SiteGround"],
	[/webnames\.ca$/, "Webnames.ca"]
];
const MAIL: [RegExp, string][] = [
	[/google(mail)?\.com$/, "Google"],
	[/outlook\.com$/, "Microsoft"],
	[/secureserver\.net$/, "GoDaddy"],
	[/zoho/, "Zoho"],
	[/icloud\.com$/, "Apple iCloud"],
	[/protonmail\.ch$/, "Proton"],
	[/registrar-servers\.com$|privateemail\.com$/, "Namecheap"],
	[/messagingengine\.com$/, "Fastmail"]
];
const nameFrom = (hosts: string[], known: [RegExp, string][]) =>
	hosts.map((host) => known.find(([test]) => test.test(host))?.[1]).find(Boolean) ?? hosts[0] ?? "";

// "https://www.Example.ca/about" becomes "example.ca", or null if it isn't a domain
export function readDomain(text: string): string | null {
	const given = text.trim();
	const address = /^https?:\/\//i.test(given) ? given : `https://${given}`;
	if (!URL.canParse(address)) return null;
	const host = new URL(address).hostname.replace(/^www\./, "").replace(/\.$/, "");
	return /^([a-z\d]([a-z\d-]*[a-z\d])?\.)+[a-z][a-z\d-]*[a-z\d]$/.test(host) ? host : null;
}

type Entity = { roles?: string[]; vcardArray?: [string, [string, object, string, unknown][]] };
type Rdap = { entities?: Entity[]; events?: { eventAction: string; eventDate: string }[] };

// The registrar's company name can be unfamiliar, so its website is given as well
export function readRegistrar({ entities = [], events = [] }: Rdap) {
	const card = entities.find((e) => e.roles?.includes("registrar"))?.vcardArray?.[1] ?? [];
	const field = (key: string) => {
		const value = card.find(([k]) => k === key)?.[3];
		return typeof value === "string" ? value.slice(0, 200) : "";
	};
	const site = URL.canParse(field("url"))
		? new URL(field("url")).hostname.replace(/^www\./, "")
		: "";
	const [name] = [field("fn")];
	return {
		registrar: name && site ? `${name} (${site})` : name || site,
		expires: events.find((e) => e.eventAction === "expiration")?.eventDate.slice(0, 10) ?? ""
	};
}

const orNone = <T>(work: Promise<T[]>) => work.catch(() => [] as T[]);

type Registries = { services: [string[], string[]][] };

// The registry that looks after this ending, from IANA's list. Always the encrypted address
export const registryFor = ({ services }: Registries, name: string) =>
	services
		.find(([endings]) => endings.includes(name.split(".").at(-1)!))?.[1]
		.find((url) => url.startsWith("https://")) ?? null;

async function fetchJson<T>(url: string): Promise<T | null> {
	const reply = await fetch(url, {
		headers: { accept: "application/rdap+json, application/json" },
		signal: AbortSignal.timeout(6000)
	});
	return reply.ok ? ((await reply.json()) as T) : null;
}

// A few registries refuse or have no public service, which leaves the registrar blank
async function askRegistry(name: string): Promise<Rdap | null> {
	try {
		const list = await fetchJson<Registries>("https://data.iana.org/rdap/dns.json");
		const registry = list && registryFor(list, name);
		return registry ? await fetchJson<Rdap>(`${registry}domain/${name}`) : null;
	} catch (problem) {
		console.error("Couldn't ask a domain registry:", (problem as Error).name);
		return null;
	}
}

export async function lookUpDomain(name: string, now: Date): Promise<DomainRecord | null> {
	const [rdap, servers, mail, addresses] = await Promise.all([
		askRegistry(name),
		orNone(resolveNs(name)),
		orNone(resolveMx(name)),
		orNone(resolve4(name))
	]);
	if (!rdap && !servers.length && !addresses.length) return null;
	return {
		name,
		...readRegistrar(rdap ?? {}),
		dns: nameFrom(servers.sort(), DNS),
		email: nameFrom(
			mail.sort((a, b) => a.priority - b.priority).map((m) => m.exchange),
			MAIL
		),
		checked: now.toISOString()
	};
}
