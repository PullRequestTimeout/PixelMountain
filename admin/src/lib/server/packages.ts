// Finds packages with known vulnerabilities, from a site's package-lock.json and the free OSV database.
// Only package names and versions are sent there.
import type { Level } from "#lib/sites.ts";
import type { Tools } from "./site-tools.ts";

const OSV = "https://api.osv.dev/v1";
const BATCH = 500;
// More than this says enough
const DETAILS = 80;

export type Package = { name: string; version: string; dev: boolean };
export type Vulnerable = Package & { ids: string[]; level: Level; fixed: string | null };

type Lock = {
	packages?: Record<
		string,
		{ name?: string; version?: string; dev?: boolean; devOptional?: boolean; link?: boolean }
	>;
};

// Usually listed with the build tools, though part of each runs on the live site
const FRAMEWORKS =
	/^(@sveltejs\/(kit|adapter-.+)|svelte|cookie|devalue|set-cookie-parser|next|nuxt|astro|gatsby|react|react-dom|vue)$/;

export function readLock(lock: Lock): Package[] | null {
	// Older lockfiles list them another way
	if (!lock?.packages) return null;
	const found = new Map<string, Package>();
	for (const [path, { name: alias, version, dev, devOptional, link }] of Object.entries(
		lock.packages
	)) {
		const at = path.lastIndexOf("node_modules/");
		if (at < 0 || link || !version) continue;
		const name = alias ?? path.slice(at + "node_modules/".length);
		const key = `${name}@${version}`;
		const tool = !!(dev || devOptional) && !FRAMEWORKS.test(name);
		// Used on the site if it is anywhere
		found.set(key, { name, version, dev: tool && (found.get(key)?.dev ?? true) });
	}
	return [...found.values()];
}

const numbers = (version: string) => version.split(/[-+]/)[0].split(".").map(Number);
export function isBefore(a: string, b: string): boolean {
	const [left, right] = [numbers(a), numbers(b)];
	for (const i of [0, 1, 2])
		if ((left[i] || 0) !== (right[i] || 0)) return (left[i] || 0) < (right[i] || 0);
	// 2.0.0-beta comes before 2.0.0
	return a.includes("-") && !b.includes("-");
}

type Vulnerability = {
	id: string;
	withdrawn?: string;
	database_specific?: { severity?: string };
	affected?: {
		package?: { ecosystem?: string; name?: string };
		ranges?: { type?: string; events?: { introduced?: string; fixed?: string }[] }[];
	}[];
};

// The first version after this one that fixes it
export function fixedIn({ affected = [] }: Vulnerability, { name, version }: Package) {
	const fixes = affected
		.filter((a) => a.package?.ecosystem === "npm" && a.package.name === name)
		.flatMap((a) => a.ranges ?? [])
		.flatMap((r) => r.events ?? [])
		.flatMap((e) => (e.fixed && isBefore(version, e.fixed) ? [e.fixed] : []));
	return fixes.sort((a, b) => (isBefore(a, b) ? -1 : 1))[0] ?? null;
}

const SEVERE = ["HIGH", "CRITICAL"];
// A build tool never reaches visitors, so it's less urgent
export function levelOf({ id, database_specific }: Vulnerability, dev: boolean): Level {
	const severity = database_specific?.severity?.toUpperCase() ?? "";
	// "MAL" is a package that was made to do harm, wherever it's used
	if (id.startsWith("MAL-")) return "high";
	if (dev || severity === "LOW") return "low";
	return SEVERE.includes(severity) ? "high" : "medium";
}

async function inTens<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
	const done: R[] = [];
	for (let i = 0; i < items.length; i += 10)
		done.push(...(await Promise.all(items.slice(i, i + 10).map(work))));
	return done;
}

// Null if the lockfile couldn't be read. Throws if OSV can't be reached
export async function findVulnerable(tools: Tools, repo: string): Promise<Vulnerable[] | null> {
	const lock = (await tools.lockfile(repo)) as Lock | null;
	const packages = lock && readLock(lock);
	if (!packages) return null;

	const matches: { from: Package; id: string }[] = [];
	for (let i = 0; i < packages.length; i += BATCH) {
		const some = packages.slice(i, i + BATCH);
		const { results } = await tools.json<{ results: { vulns?: { id: string }[] }[] }>(
			`${OSV}/querybatch`,
			{
				queries: some.map(({ name, version }) => ({ package: { ecosystem: "npm", name }, version }))
			}
		);
		if (results?.length !== some.length) throw new Error("OSV left some out");
		results.forEach(({ vulns = [] }, n) =>
			matches.push(...vulns.map(({ id }) => ({ from: some[n], id })))
		);
	}
	// The ones visitors could be affected by first, in case there are too many to look up
	const ids = [
		...new Set(matches.toSorted((a, b) => +a.from.dev - +b.from.dev).map((m) => m.id))
	].slice(0, DETAILS);
	const details = await inTens(ids, (id) =>
		tools.json<Vulnerability>(`${OSV}/vulns/${encodeURIComponent(id)}`)
	);
	const known = new Map(details.map((d) => [d.id, d]));

	const found = new Map<string, Vulnerable>();
	for (const { from, id } of matches) {
		const detail = known.get(id) ?? { id };
		if (detail.withdrawn) continue;
		const key = `${from.name}@${from.version}`;
		const entry = found.get(key) ?? { ...from, ids: [], level: "low" as Level, fixed: null };
		const level = levelOf(detail, from.dev);
		const fixed = fixedIn(detail, from);
		entry.ids.push(id);
		if (level === "high" || (level === "medium" && entry.level === "low")) entry.level = level;
		// Far enough to fix them all
		if (fixed && (!entry.fixed || isBefore(entry.fixed, fixed))) entry.fixed = fixed;
		found.set(key, entry);
	}
	return [...found.values()];
}

// Told apart by package as well, because one vulnerability can affect several
export const seriousIds = (found: Vulnerable[]) =>
	found.filter((v) => v.level === "high").flatMap((v) => v.ids.map((id) => `${v.name}:${id}`));
