// Downloads the build brief. Signed-in only, like every unlisted route
import { error } from "@sveltejs/kit";
import { briefName, buildBrief, type BriefProject } from "#lib/brief.ts";
import { isWebsite } from "#lib/projects.ts";
import { must } from "#lib/server/records.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params, locals: { supabase } }) => {
	const project = must(
		await supabase
			.from("projects")
			.select(
				`name, package, stage, launch_on, known, client:clients(name),
				items:project_items(id, key, label, priority, status, waiting_on, due_on),
				forms:form_requests(created_at, questions, contact:contacts(name), answers:form_answers(question_id, value, skipped))`
			)
			.eq("id", params.id)
			.maybeSingle()
			.overrideTypes<BriefProject, { merge: false }>()
	);
	if (!isWebsite(project.package)) error(404, "Only websites have a build brief");
	return new Response(buildBrief(project, new Date()), {
		headers: {
			"content-type": "text/markdown; charset=utf-8",
			"content-disposition": `attachment; filename="${briefName(project)}"`
		}
	});
};
