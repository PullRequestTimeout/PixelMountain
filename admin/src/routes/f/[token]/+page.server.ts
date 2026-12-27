import { readAnswers } from "#lib/forms/answers.ts";
import { isWebsite } from "#lib/projects.ts";
import { findForm, recipientFor } from "#lib/server/client-form.ts";
import type { PageServerLoad } from "./$types";

// Everything returned here can be read by anyone with the link
export const load: PageServerLoad = async ({ params }) => {
	const form = await findForm(params.token);
	const name = form.contact?.name ?? "there";
	const website = isWebsite(form.project.package);
	if (form.status === "done")
		return { finished: true, name, website, questions: [], saved: {}, known: {}, recipient: null };
	return {
		finished: false,
		name,
		website,
		questions: form.questions,
		saved: readAnswers(form.answers),
		// Only encrypts, so it's safe for anyone to have
		recipient: await recipientFor(form),
		known: form.questions.some((q) => q.type === "confirm")
			? (form.project.known.details ?? {})
			: {}
	};
};
