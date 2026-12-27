// Monthly reports to clients whose sites Jacob looks after. Each waits in "Ready to send" like a
// check-in, and links to a page with the numbers, which never says what's wrong with a site.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
	describeReport,
	domainOf,
	formatMonth,
	isClear,
	uptime,
	type Report,
	type Result
} from "#lib/sites.ts";
import { fill } from "#lib/templates.ts";
import { dayIn, startOfDay } from "#lib/time.ts";
import { isOff, type Unsubscribed } from "#lib/unsubscribe.ts";
import { loadWords, TITLES } from "./messages.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { readReportToken } from "./tokens.ts";

// Later than this, last month is old news
const UNTIL_DAY = 10;
// Too few days wouldn't say much about a month
const MIN_DAYS = 14;

// The first of last month, and of this one, in Vancouver
export function lastMonth(now: Date): { from: string; to: string } {
	const to = `${dayIn(now).slice(0, 7)}-01`;
	const [year, month] = to.split("-").map(Number);
	const from =
		month === 1 ? `${year - 1}-12-01` : `${year}-${String(month - 1).padStart(2, "0")}-01`;
	return { from, to };
}

type Contact = {
	id: string;
	name: string;
	email: string | null;
	phone: string | null;
	is_main: boolean;
	unsubscribed: Unsubscribed;
};
type Row = {
	id: string;
	client_id: string;
	url: string;
	client: { name: string; reminders_paused_until: string | null; contacts: Contact[] } | null;
	site_days: { day: string; checks: number; failures: number }[];
	outages: { started_at: string; ended_at: string | null }[];
	site_speeds: { month: string; score: number }[];
	security_checks: { created_at: string; results: Result[] }[];
	reports: { month: string }[];
};

export function buildReport(
	site: Pick<Row, "url" | "site_days" | "outages" | "site_speeds" | "security_checks">,
	{ from, to }: { from: string; to: string }
): { report: Report; days: number } {
	const days = site.site_days.filter((d) => d.day >= from && d.day < to);
	const [start, end] = [from, to].map((day) => startOfDay(day).getTime());
	// Only the part that was in this month
	const lengths = site.outages
		.map(
			(o) =>
				Math.min(o.ended_at ? Date.parse(o.ended_at) : end, end) -
				Math.max(Date.parse(o.started_at), start)
		)
		.filter((ms) => ms > 0);
	// The newest one that month, and only if it found nothing serious. Anything else is for him to fix first
	const check = site.security_checks
		.filter((c) => Date.parse(c.created_at) >= start && Date.parse(c.created_at) < end)
		.toSorted((a, b) => b.created_at.localeCompare(a.created_at))[0];
	return {
		days: days.length,
		report: {
			domain: domainOf(site.url),
			uptime: uptime(days),
			checks: days.reduce((sum, d) => sum + d.checks, 0),
			outages: { count: lengths.length, ms: lengths.reduce((sum, ms) => sum + ms, 0) },
			speed: site.site_speeds.find((s) => s.month === from)?.score ?? null,
			secure_on: check && isClear(check.results) ? dayIn(new Date(check.created_at)) : null
		}
	};
}

// Run inside business hours. Safe to run twice
export async function suggestReports(
	database: SupabaseClient,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<{ reports: number; failed: number }> {
	const done = { reports: 0, failed: 0 };
	if (Number(dayIn(now).slice(8)) > UNTIL_DAY) return done;
	const month = lastMonth(now);
	const { data, error } = await database
		.from("sites")
		.select(
			`id, client_id, url,
			client:clients(name, reminders_paused_until, contacts(id, name, email, phone, is_main, unsubscribed)),
			site_days(day, checks, failures), outages(started_at, ended_at), site_speeds(month, score),
			security_checks(created_at, results), reports(month)`
		)
		.eq("active", true)
		.eq("send_reports", true)
		.order("created_at")
		.overrideTypes<Row[], { merge: false }>();
	if (error) {
		console.error("Couldn't load sites for reports:", error.code);
		return { ...done, failed: 1 };
	}
	const several = (client: string) => data.filter((s) => s.client_id === client).length > 1;

	for (const site of data) {
		const { client, client_id } = site;
		if (!client || site.reports.some((r) => r.month === month.from)) continue;
		if (client.reminders_paused_until && new Date(client.reminders_paused_until) > now) continue;
		const contact = client.contacts.find((c) => c.is_main);
		if (!contact || isOff(contact.unsubscribed, "updates") || !(contact.email || contact.phone))
			continue;
		const { report, days } = buildReport(site, month);
		if (days < MIN_DAYS) continue;

		const words = await loadWords(database, "report");
		if ("problem" in words) return { ...done, failed: done.failed + 1 };
		const added = await database
			.from("reports")
			.insert({ site_id: site.id, month: month.from, content: report })
			.select("id")
			.single();
		// Written by another run at the same time
		if (added.error?.code === "23505") continue;
		const id = added.data?.id;
		const message = id
			? await database
					.from("messages")
					.insert({
						kind: "report",
						key: `report:${id}`,
						client_id,
						contact_id: contact.id,
						report_id: id,
						...fill(words, {
							name: contact.name,
							business: client.name,
							package: "website",
							...(several(client_id) && { project: report.domain }),
							month: formatMonth(month.from, false),
							results: describeReport(report)
						})
					})
					.select("id")
					.single()
			: added;
		if (message.error) {
			console.error("Couldn't write a report:", message.error.code);
			// Tried again next hour
			if (id) await database.from("reports").delete().eq("id", id);
			done.failed++;
			continue;
		}
		done.reports++;
		await announce(
			database,
			{
				key: `message:${message.data!.id}`,
				client_id,
				title: TITLES.report(client.name),
				body: "It's written. Tap to check it, then send or skip it.",
				url: `/messages/${message.data!.id}`
			},
			push
		);
	}
	return done;
}

export type PublicReport = { month: string; content: Report };

// For whoever holds the link. Only that one report is ever read
export async function openReport(
	database: SupabaseClient,
	token: string,
	secret: string
): Promise<PublicReport | "missing" | "failed"> {
	const id = readReportToken(token, secret);
	if (!id) return "missing";
	const { data, error } = await database
		.from("reports")
		.select("month, content")
		.eq("id", id)
		.maybeSingle()
		.overrideTypes<PublicReport, { merge: false }>();
	if (error) {
		console.error("Couldn't open a report:", error.code);
		return "failed";
	}
	return data ?? "missing";
}
