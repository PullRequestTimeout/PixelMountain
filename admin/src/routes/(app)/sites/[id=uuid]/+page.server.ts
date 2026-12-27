import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { must, read, refused, unsaved } from "#lib/server/records.ts";
import { SiteFields, TAKEN } from "#lib/server/site-fields.ts";
import { BY_HAND, domainOf, uptime, type ByHand, type Result, type Site } from "#lib/sites.ts";
import { keysOf } from "#lib/projects.ts";
import { dayIn } from "#lib/time.ts";
import type { Actions, PageServerLoad } from "./$types";

type Row = Site & {
	client: { id: string; name: string } | null;
	site_days: { day: string; checks: number; failures: number }[];
	outages: { id: string; started_at: string; ended_at: string | null; problem: string }[];
	site_speeds: { month: string; score: number }[];
	security_checks: { id: string; created_at: string; results: Result[]; by_hand: ByHand[] }[];
};
const DAY = 86_400_000;

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	const [found, clients] = await Promise.all([
		supabase
			.from("sites")
			.select(
				`id, client_id, url, repo, active, send_reports, checked_at, fails, down_since, problem,
				certificate_expires_at, created_at, client:clients(id, name), site_days(day, checks, failures),
				outages(id, started_at, ended_at, problem), site_speeds(month, score),
				security_checks(id, created_at, results, by_hand)`
			)
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<Row, { merge: false }>(),
		supabase
			.from("clients")
			.select("id, name")
			.order("name")
			.overrideTypes<{ id: string; name: string }[], { merge: false }>()
	]);
	const { site_days, outages, site_speeds, security_checks, ...site } = must(found);
	const now = new Date();
	const since = dayIn(new Date(now.getTime() - 30 * DAY));
	const newest = <T>(rows: T[], by: (row: T) => string) =>
		rows.toSorted((a, b) => by(b).localeCompare(by(a)));
	return {
		site,
		domain: domainOf(site.url),
		clients: must(clients),
		uptime: uptime(site_days.filter((d) => d.day > since)),
		outages: newest(outages, (o) => o.started_at).slice(0, 10),
		speed: newest(site_speeds, (s) => s.month)[0] ?? null,
		check: newest(security_checks, (c) => c.created_at)[0] ?? null,
		now
	};
};

const ByHandFields = z.object({ check: z.uuid() });

export const actions: Actions = {
	details: async ({ request, params, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, SiteFields);
		if (invalid) return invalid;
		const before = await supabase
			.from("sites")
			.select("url, repo")
			.eq("id", params.id)
			.maybeSingle();
		const { url, repo } = must(before) as Pick<Site, "url" | "repo">;
		const saved = await supabase
			.from("sites")
			.update({
				...fields,
				// Another address starts afresh
				...(fields.url !== url && {
					checked_at: null,
					fails: 0,
					down_since: null,
					problem: "",
					certificate_expires_at: null
				}),
				...(fields.repo !== repo && { packages_checked_at: null, known_vulnerabilities: [] })
			})
			.eq("id", params.id)
			.select("id");
		if (saved.error?.code === "23505") return fail(400, { problem: TAKEN });
		return (
			unsaved(saved) ??
			(fields.url !== url ? await closeOutage(supabase, params.id) : undefined) ??
			undefined
		);
	},

	// Paused sites aren't checked at all
	active: async ({ request, params, locals: { supabase } }) => {
		const active = (await request.formData()).get("active") === "yes";
		return (
			unsaved(
				await supabase
					.from("sites")
					.update({ active, fails: 0, down_since: null, problem: "" })
					.eq("id", params.id)
					.select("id")
			) ??
			(await closeOutage(supabase, params.id)) ??
			undefined
		);
	},

	by_hand: async ({ request, params, locals: { supabase } }) => {
		const form = await request.formData();
		const parsed = ByHandFields.safeParse({ check: form.get("check") });
		const ticked = z.array(z.enum(keysOf(BY_HAND))).safeParse(form.getAll("by_hand"));
		if (!parsed.success || !ticked.success)
			return fail(400, { problem: "That didn't save. Please try again." });
		return (
			unsaved(
				await supabase
					.from("security_checks")
					.update({ by_hand: ticked.data })
					.eq("id", parsed.data.check)
					.eq("site_id", params.id)
					.select("id")
			) ?? undefined
		);
	},

	remove: async ({ params, locals: { supabase } }) => {
		const problem = unsaved(await supabase.from("sites").delete().eq("id", params.id).select("id"));
		if (problem) return problem;
		redirect(303, "/sites");
	}
};

// Nobody's watching it any more, so when it really ended isn't known
const closeOutage = async (supabase: App.Locals["supabase"], id: string) =>
	refused(
		await supabase
			.from("outages")
			.update({ ended_at: new Date().toISOString() })
			.eq("site_id", id)
			.is("ended_at", null)
	);
