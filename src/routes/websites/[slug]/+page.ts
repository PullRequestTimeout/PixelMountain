import { error } from "@sveltejs/kit";
import { getWebsite, websites } from "$lib/content/websites";
import type { PageLoad } from "./$types";

export const load: PageLoad = ({ params }) => {
	const index = websites.findIndex((w) => w.slug === params.slug);
	const project = getWebsite(params.slug);
	if (!project) error(404, "Project not found");

	return {
		project,
		index,
		total: websites.length,
		next: websites[(index + 1) % websites.length]
	};
};
