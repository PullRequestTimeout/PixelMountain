import { readAnswers } from "#lib/forms/answers.ts";
import { findForm } from "#lib/server/client-form.ts";
import type { PageServerLoad } from "./$types";

// Everything returned here can be read by anyone with the link
export const load: PageServerLoad = async ({ params }) => {
	const form = await findForm(params.token);
	const name = form.contact?.name ?? "there";
	if (form.status === "done") return { finished: true, name, questions: [], saved: {}, known: {} };
	return {
		finished: false,
		name,
		questions: form.questions,
		saved: readAnswers(form.answers),
		known: form.questions.some((q) => q.type === "confirm")
			? (form.project.known.details ?? {})
			: {}
	};
};
