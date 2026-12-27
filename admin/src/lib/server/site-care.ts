// The slower checks on each site, a little every hour: vulnerable packages once a day, speed once a
// month, asking for a security check every quarter, and writing the monthly reports.
import type { SupabaseClient } from "@supabase/supabase-js";
import { domainOf, isCheckDue, type Site } from "#lib/sites.ts";
import { dayIn } from "#lib/time.ts";
import { announce, isFirst } from "./notifications.ts";
import { findVulnerable, seriousIds } from "./packages.ts";
import type { Notice } from "./push.ts";
import { inBusinessHours } from "./reminders.ts";
import { suggestReports } from "./reports.ts";
import { runSecurityCheck } from "./security.ts";
import type { Tools } from "./site-tools.ts";

const DAY = 86_400_000;
type Push = (notice: Notice) => Promise<number>;
type Row = Pick<Site, "id" | "client_id" | "url" | "repo" | "created_at"> & {
	packages_checked_at: string | null;
	known_vulnerabilities: string[];
	security_checks: { created_at: string }[];
	site_speeds: { month: string }[];
};

// Also keeps the list of what he's been told about
const learn = (database: SupabaseClient, id: string, serious: string[] | null, now: Date) =>
	database
		.from("sites")
		.update({
			packages_checked_at: now.toISOString(),
			...(serious && { known_vulnerabilities: serious })
		})
		.eq("id", id);

// Between the quarterly checks, only a new serious one is worth interrupting him for
async function watchPackages(
	database: SupabaseClient,
	sites: Row[],
	now: Date,
	tools: Tools,
	push: Push
): Promise<boolean> {
	const site = sites
		.filter(
			(s) =>
				s.repo &&
				(!s.packages_checked_at || now.getTime() - Date.parse(s.packages_checked_at) >= DAY)
		)
		.toSorted((a, b) =>
			(a.packages_checked_at ?? "").localeCompare(b.packages_checked_at ?? "")
		)[0];
	if (!site) return true;
	let serious: string[] | null = null;
	try {
		const found = await findVulnerable(tools, site.repo);
		serious = found && seriousIds(found);
	} catch (problem) {
		console.error("Couldn't check packages:", (problem as Error).name);
	}
	// Saved even if it couldn't be checked, so the next site gets its turn
	const { error } = await learn(database, site.id, serious, now);
	if (error) {
		console.error("Couldn't save a package check:", error.code);
		return false;
	}
	const fresh = serious?.filter((id) => !site.known_vulnerabilities.includes(id)) ?? [];
	if (fresh.length) {
		const names = [...new Set(fresh.map((id) => id.slice(0, id.lastIndexOf(":"))))];
		await announce(
			database,
			{
				key: `packages:${site.id}:${dayIn(now)}`,
				client_id: site.client_id,
				title: `${domainOf(site.url)} needs an update`,
				body: `A serious vulnerability was found in ${names[0]}${names.length > 1 ? ` and ${names.length - 1} more` : ""}. Run its security check.`,
				url: `/sites/${site.id}`
			},
			push
		);
	}
	return true;
}

// One site at a time, because Google takes a while. Tried once a day until it works
async function measureSpeed(database: SupabaseClient, sites: Row[], now: Date, tools: Tools) {
	const month = `${dayIn(now).slice(0, 7)}-01`;
	for (const site of sites) {
		if (site.site_speeds.some((s) => s.month === month)) continue;
		if (!(await isFirst(database, `speed:${site.id}:${dayIn(now)}`))) continue;
		try {
			const score = await tools.speed(site.url);
			if (score === null) return true;
			const { error } = await database
				.from("site_speeds")
				.upsert({ site_id: site.id, month, score }, { onConflict: "site_id,month" });
			if (error) console.error("Couldn't save a speed score:", error.code);
			return !error;
		} catch (problem) {
			console.error("Couldn't measure a site's speed:", (problem as Error).message);
			return true;
		}
	}
	return true;
}

export const lastCheck = (site: { security_checks: { created_at: string }[] }) =>
	site.security_checks
		.map((c) => c.created_at)
		.toSorted()
		.at(-1) ?? null;

async function askForChecks(database: SupabaseClient, sites: Row[], now: Date, push: Push) {
	// A day to add the rest first
	const due = sites.filter(
		(s) => isCheckDue(lastCheck(s), now) && now.getTime() - Date.parse(s.created_at) >= DAY
	);
	if (!due.length) return;
	// Once a month until it's done
	const key = `security:${dayIn(now).slice(0, 7)}`;
	if (!(await isFirst(database, key))) return;
	await announce(
		database,
		{
			key,
			client_id: null,
			title: "Time for a security check",
			body: `${due.length === 1 ? domainOf(due[0].url) : `${due.length} websites`} ${due.length === 1 ? "is" : "are"} due. It takes a minute to run.`,
			url: "/sites"
		},
		push
	);
}

export async function careForSites(
	database: SupabaseClient,
	now: Date,
	tools: Tools,
	push: Push
): Promise<{ reports: number; failed: number }> {
	const { data, error } = await database
		.from("sites")
		.select(
			`id, client_id, url, repo, created_at, packages_checked_at, known_vulnerabilities,
			security_checks(created_at), site_speeds(month)`
		)
		.eq("active", true)
		.order("created_at")
		.overrideTypes<Row[], { merge: false }>();
	if (error) {
		console.error("Couldn't load sites:", error.code);
		return { reports: 0, failed: 1 };
	}
	let written = { reports: 0, failed: 0 };
	if (inBusinessHours(now)) {
		await askForChecks(database, data, now, push);
		written = await suggestReports(database, now, push);
	}
	const worked = await Promise.all([
		watchPackages(database, data, now, tools, push),
		measureSpeed(database, data, now, tools)
	]);
	return { ...written, failed: written.failed + worked.filter((w) => !w).length };
}

// Runs the full check on one site and saves it. Returns what went wrong, or null
export async function checkSecurity(
	database: SupabaseClient,
	id: string,
	now: Date,
	tools: Tools
): Promise<string | null> {
	const found = await database.from("sites").select("url, repo").eq("id", id).maybeSingle();
	if (found.error) return "Couldn't reach the database. Please try again.";
	if (!found.data) return "This site was removed.";
	const { results, serious } = await runSecurityCheck(tools, found.data, now);
	const saved = await database.from("security_checks").insert({ site_id: id, results });
	if (saved.error) {
		console.error("Couldn't save a security check:", saved.error.code);
		return "That didn't save. Please try again.";
	}
	// He's looking at the results, so these don't need announcing
	if (serious) await learn(database, id, serious, now);
	return null;
}
