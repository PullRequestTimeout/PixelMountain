// The routine security check: read-only, and only ever on a site that's been added. It isn't a
// penetration test. Each part turns what it finds into a Result with a suggested fix.
import {
	certificateDays,
	CERTIFICATE_DAYS,
	domainOf,
	type Level,
	type Result
} from "#lib/sites.ts";
import { findVulnerable, seriousIds, type Vulnerable } from "./packages.ts";
import { describeProblem, type Page } from "./site-fetch.ts";
import type { Tools } from "./site-tools.ts";

const ok = (id: string, label: string): Result => ({ id, label, state: "ok" });
const unknown = (id: string, label: string, detail: string): Result => ({
	id,
	label,
	state: "unknown",
	detail
});
const problem = (id: string, label: string, level: Level, detail: string, fix: string): Result => ({
	id,
	label,
	state: "problem",
	level,
	detail,
	fix
});

const PACKAGES = "Packages with known vulnerabilities";
export function checkPackages(found: Vulnerable[]): Result[] {
	if (!found.length) return [ok("packages", PACKAGES)];
	const many = (count: number) =>
		count === 1 ? "a known vulnerability" : `${count} known vulnerabilities`;
	return found.map(({ name, version, ids, level, fixed, dev }) =>
		problem(
			`package:${name}@${version}`,
			name,
			level,
			`Version ${version} has ${many(ids.length)} (${ids.slice(0, 3).join(", ")}${ids.length > 3 ? " and more" : ""}).${dev ? " It's listed as a build tool, so visitors are unlikely to be affected." : ""}`,
			fixed
				? `Update it to ${fixed} or later. Try npm audit fix first.`
				: "There's no fixed version yet. Look for another package if the site relies on it."
		)
	);
}

const HTTPS = "Secure connection";
export function checkHttps(page: Page, plain: Page | null, now: Date): Result[] {
	const days = page.certificateExpires && certificateDays(page.certificateExpires, now);
	const results: Result[] = [];
	if (page.url.startsWith("http:"))
		results.push(
			problem(
				"https",
				HTTPS,
				"high",
				"It sends visitors to an address that isn't secure.",
				"Change the redirect to https."
			)
		);
	if (typeof days === "number" && days <= CERTIFICATE_DAYS)
		results.push(
			problem(
				"certificate",
				"Certificate",
				"high",
				`It expires in ${days} ${days === 1 ? "day" : "days"}, and should have renewed by now.`,
				"Renew it in the host's domain settings, and check the domain still points there."
			)
		);
	// Some hosts don't answer without https at all, which is fine
	if (plain && !(plain.headers.location ?? "").startsWith("https://"))
		results.push(
			problem(
				"redirect",
				"Redirect to https",
				"medium",
				"Visitors who use http:// aren't moved to the secure address.",
				"Turn on Force HTTPS in the host's settings."
			)
		);
	return results.length ? results : [ok("https", HTTPS)];
}

const HEADERS = "Security headers";
export function checkHeaders({ headers }: Page): Result[] {
	const policy = headers["content-security-policy"] ?? "";
	const wanted: [string, boolean][] = [
		["Strict-Transport-Security", !!headers["strict-transport-security"]],
		["Content-Security-Policy", !!policy],
		["X-Content-Type-Options", /nosniff/i.test(headers["x-content-type-options"] ?? "")],
		["X-Frame-Options", !!headers["x-frame-options"] || policy.includes("frame-ancestors")],
		["Referrer-Policy", !!headers["referrer-policy"]]
	];
	const missing = wanted.filter(([, there]) => !there).map(([name]) => name);
	if (!missing.length) return [ok("headers", HEADERS)];
	return [
		problem(
			"headers",
			HEADERS,
			missing.includes("Strict-Transport-Security") ? "medium" : "low",
			`Missing: ${missing.join(", ")}.`,
			"Add them to the site's netlify.toml or _headers file, then check that every page still works."
		)
	];
}

const MIXED = "Everything loads securely";
// The limits keep a hostile page from taking forever to read. Only what a page loads or sends to. Ordinary links to http sites are fine
export function checkMixed({ body }: Page): Result[] {
	const found = [
		...body.matchAll(
			/<(?:script|img|iframe|video|audio|source|embed|form)\b[^>]{0,2000}?\s(?:src|action)\s*=\s*["']?(http:\/\/[^"'\s>]+)/gi
		),
		...[...body.matchAll(/<link\b[^>]{0,2000}>/gi)].flatMap(([tag]) =>
			/rel\s*=\s*["']?[^"'>]*\b(stylesheet|icon|preload)\b/i.test(tag)
				? [...tag.matchAll(/href\s*=\s*["']?(http:\/\/[^"'\s>]+)/gi)]
				: []
		)
	];
	if (!found.length) return [ok("mixed", MIXED)];
	return [
		problem(
			"mixed",
			MIXED,
			"medium",
			`The home page uses ${found.length} ${found.length === 1 ? "thing" : "things"} from an address that isn't secure, such as ${found[0][1].slice(0, 120)}`,
			"Change http:// to https:// in those addresses."
		)
	];
}

// What each file would look like, so a site that answers everything with its home page isn't blamed
const FILES: [string, RegExp][] = [
	["/.env", /^[ \t]*(export[ \t]+)?[A-Z][A-Z0-9_]+[ \t]*=[ \t]*\S/m],
	["/.git/config", /^[ \t]*\[core\]/m],
	["/.git/HEAD", /^ref: refs\//],
	["/.DS_Store", /Bud1/],
	["/wp-config.php.bak", /DB_PASSWORD/],
	["/backup.sql", /\b(CREATE TABLE|INSERT INTO)\b/i],
	["/database.sql", /\b(CREATE TABLE|INSERT INTO)\b/i]
];
const EXPOSED = "Private files";
export const PATHS = FILES.map(([path]) => path);
// Their content is never kept
export function checkFiles(pages: (Page | null)[]): Result[] {
	if (pages.every((page) => !page))
		return [unknown("files", EXPOSED, "The site didn't answer when asked for them.")];
	const open = FILES.filter(([, looks], i) => {
		const page = pages[i];
		return (
			page?.status === 200 && !/<!doctype html|<html/i.test(page.body) && looks.test(page.body)
		);
	}).map(([path]) => path);
	if (!open.length) return [ok("files", EXPOSED)];
	return [
		problem(
			"files",
			EXPOSED,
			open.every((path) => path === "/.DS_Store") ? "low" : "high",
			`Anyone can open ${open.join(", ")}.`,
			"Remove them from what's published, then change any password or key they contain."
		)
	];
}

const SPF = "Which servers can send their email (SPF)";
const DMARC = "What happens to faked email (DMARC)";
export function checkEmail(spf: string[], dmarc: string[], mail: boolean): Result[] {
	const results: Result[] = [];
	const records = spf.filter((r) => /^v=spf1(\s|$)/i.test(r));
	if (records.length !== 1)
		results.push(
			problem(
				"spf",
				SPF,
				mail ? "medium" : "low",
				records.length
					? "There are several SPF records, so mail providers ignore them all."
					: "There's no SPF record, which makes their address easier to fake.",
				records.length
					? "Combine them into one record."
					: mail
						? "Add the SPF record their email provider gives, as a TXT record on the domain."
						: "The domain has no email, so add a TXT record: v=spf1 -all"
			)
		);
	else if (/\s\+?all\b/i.test(records[0]))
		results.push(
			problem(
				"spf",
				SPF,
				"high",
				"The SPF record lets any server send email as them.",
				"Change +all at the end to ~all."
			)
		);
	else results.push(ok("spf", SPF));

	const policy = dmarc.find((r) => /^v=DMARC1/i.test(r))?.match(/\bp\s*=\s*(\w+)/i)?.[1];
	if (!policy)
		results.push(
			problem(
				"dmarc",
				DMARC,
				mail ? "medium" : "low",
				"There's no DMARC record, so faked email from their address is more likely to arrive.",
				"Add a TXT record at _dmarc on the domain, starting with: v=DMARC1; p=none"
			)
		);
	else if (policy.toLowerCase() === "none")
		results.push(
			problem(
				"dmarc",
				DMARC,
				"low",
				"The DMARC record is only watching, and doesn't stop anything yet.",
				"Once their own email passes, change p=none to p=quarantine."
			)
		);
	else results.push(ok("dmarc", DMARC));
	return results;
}

const quietly = <T>(work: Promise<T>) => work.catch(() => null);

type Checked = { results: Result[]; serious: string[] | null };

// `serious` is which vulnerabilities were found, or null if the packages couldn't be checked
export async function runSecurityCheck(
	tools: Tools,
	{ url, repo }: { url: string; repo: string },
	now: Date
): Promise<Checked> {
	const host = new URL(url).hostname;
	const [home, plain, files, mail, packages] = await Promise.all([
		tools.page(url).catch((failed) => ({ failed })),
		quietly(tools.page(`http://${host}/`, { redirects: 0, limit: 1000 })),
		Promise.all(
			PATHS.map((path) => quietly(tools.page(url + path, { redirects: 0, limit: 20_000 })))
		),
		tools.mail(domainOf(url)).catch(() => "failed" as const),
		repo
			? findVulnerable(tools, repo).catch((failed) => {
					console.error("Couldn't check packages:", (failed as Error).name);
					return "failed" as const;
				})
			: ("none" as const)
	]);

	const results: Result[] = [];
	if (Array.isArray(packages)) results.push(...checkPackages(packages));
	else
		results.push(
			unknown(
				"packages",
				PACKAGES,
				packages === "none"
					? "Add the site's GitHub repository to check them."
					: packages === "failed"
						? "The vulnerability database couldn't be reached. Try again later."
						: "Its package-lock.json couldn't be read. A private repository needs GITHUB_TOKEN in Netlify."
			)
		);
	if ("failed" in home)
		results.push(unknown("home", "The home page", `${describeProblem(home.failed)}.`));
	else if (home.status >= 400)
		results.push(unknown("home", "The home page", `It answered with an error (${home.status}).`));
	else results.push(...checkHttps(home, plain, now), ...checkHeaders(home), ...checkMixed(home));
	results.push(...checkFiles(files));
	if (mail === "failed")
		results.push(unknown("email", "Email records", "Their domain's records couldn't be read."));
	// An address on the host's own domain has no email to protect
	else if (mail) results.push(...checkEmail(mail.spf, mail.dmarc, mail.used));
	return { results, serious: Array.isArray(packages) ? seriousIds(packages) : null };
}
