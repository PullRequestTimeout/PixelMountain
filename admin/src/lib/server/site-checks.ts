// Every 15 minutes: is each site up? Tells Jacob after two failed checks in a row, and when it's back.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
	certificateDays,
	CERTIFICATE_DAYS,
	describeLength,
	domainOf,
	FAILS,
	type Site
} from "#lib/sites.ts";
import { dayIn } from "#lib/time.ts";
import { announce, isFirst } from "./notifications.ts";
import type { Notice } from "./push.ts";
import { describeProblem, type FetchPage } from "./site-fetch.ts";

type Push = (notice: Notice) => Promise<number>;
type Row = Pick<Site, "id" | "client_id" | "url" | "fails" | "down_since">;

// What went wrong, or an empty problem
async function visit(url: string, page: FetchPage) {
	try {
		const { status, certificateExpires } = await page(url, { limit: 50_000 });
		return {
			problem: status >= 400 ? `It answered with an error (${status})` : "",
			certificateExpires
		};
	} catch (failed) {
		return { problem: describeProblem(failed), certificateExpires: null };
	}
}

async function checkSite(
	database: SupabaseClient,
	site: Row,
	now: Date,
	page: FetchPage,
	push: Push
): Promise<boolean> {
	const { problem, certificateExpires } = await visit(site.url, page);
	const domain = domainOf(site.url);
	const fails = problem ? site.fails + 1 : 0;
	const since = problem ? (site.down_since ?? now.toISOString()) : null;
	const notice = { client_id: site.client_id, url: `/sites/${site.id}` };

	const counted = await database.rpc("count_site_check", {
		site: site.id,
		on_day: dayIn(now),
		worked: !problem
	});
	// The outage goes in before the count of failures, so one that didn't save is tried again next time
	let failed = counted.error;
	if (problem && fails >= FAILS && !failed) {
		const started = await database
			.from("outages")
			.insert({ site_id: site.id, started_at: since, problem })
			.select("id");
		// The database allows one open at a time, which is how it's only announced once
		if (!started.error)
			await announce(
				database,
				{
					...notice,
					key: `down:${site.id}:${since}`,
					title: `${domain} is down`,
					body: `${problem}.`
				},
				push
			);
		else if (started.error.code !== "23505") failed = started.error;
	}
	if (!problem && site.fails >= FAILS && !failed) {
		const ended = await database
			.from("outages")
			.update({ ended_at: now.toISOString() })
			.eq("site_id", site.id)
			.is("ended_at", null)
			.select("started_at");
		failed = ended.error;
		if (ended.data?.length) {
			const down = now.getTime() - new Date(ended.data[0].started_at).getTime();
			await announce(
				database,
				{
					...notice,
					key: `up:${site.id}:${now.toISOString()}`,
					title: `${domain} is back up`,
					body: `It was down for about ${describeLength(down)}.`
				},
				push
			);
		}
	}
	if (!failed) {
		const saved = await database
			.from("sites")
			.update({
				checked_at: now.toISOString(),
				fails,
				down_since: since,
				problem,
				...(certificateExpires && { certificate_expires_at: certificateExpires })
			})
			.eq("id", site.id);
		failed = saved.error;
	}
	if (failed) {
		console.error("Couldn't save a site check:", failed.code);
		return false;
	}

	if (certificateExpires && certificateDays(certificateExpires, now) <= CERTIFICATE_DAYS) {
		const key = `certificate:${site.id}:${certificateExpires.slice(0, 10)}`;
		if (await isFirst(database, key))
			await announce(
				database,
				{
					...notice,
					key,
					title: `${domain}'s certificate hasn't renewed`,
					body: "Browsers will warn visitors once it expires. Check the domain settings at its host."
				},
				push
			);
	}
	return true;
}

export async function checkSites(
	database: SupabaseClient,
	now: Date,
	page: FetchPage,
	push: Push
): Promise<{ checked: number; failed: number }> {
	const { data, error } = await database
		.from("sites")
		.select("id, client_id, url, fails, down_since")
		.eq("active", true)
		.overrideTypes<Row[], { merge: false }>();
	if (error) {
		console.error("Couldn't load sites:", error.code);
		return { checked: 0, failed: 1 };
	}
	const saved = await Promise.all(data.map((site) => checkSite(database, site, now, page, push)));
	const checked = saved.filter(Boolean).length;
	return { checked, failed: saved.length - checked };
}
