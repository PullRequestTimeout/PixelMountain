import { must } from "#lib/server/records.ts";
import { lastCheck } from "#lib/server/site-care.ts";
import { domainOf, isCheckDue, problemsIn, type Result, type Site } from "#lib/sites.ts";
import type { PageServerLoad } from "./$types";

type Row = Omit<Site, "client_id"> & {
	client: { name: string } | null;
	security_checks: { created_at: string; results: Result[] }[];
};

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const now = new Date();
	const sites = must(
		await supabase
			.from("sites")
			.select(
				`id, url, repo, active, send_reports, checked_at, fails, down_since, problem,
				certificate_expires_at, created_at, client:clients(name), security_checks(created_at, results)`
			)
			.order("created_at")
			.overrideTypes<Row[], { merge: false }>()
	).map(({ security_checks: checks, ...site }) => {
		const last = lastCheck({ security_checks: checks });
		const results = checks.find((c) => c.created_at === last)?.results ?? [];
		return {
			...site,
			domain: domainOf(site.url),
			last,
			due: site.active && isCheckDue(last, now),
			problems: site.active ? problemsIn(results) : [],
			unknown: results.filter((r) => r.state === "unknown").length
		};
	});
	return { sites };
};
