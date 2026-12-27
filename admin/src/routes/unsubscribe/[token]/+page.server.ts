import { fail } from "@sveltejs/kit";
import { z } from "zod";
import { emailsOff, setEmailsOff } from "#lib/server/unsubscribe-link.ts";
import { KINDS } from "#lib/unsubscribe.ts";
import type { Actions, PageServerLoad } from "./$types";

// Only looks: mail scanners open every link. Nothing about the client is returned
export const load: PageServerLoad = async ({ params }) => ({ off: await emailsOff(params.token) });

const Chosen = z.array(z.enum([...KINDS, "all"]));

export const actions: Actions = {
	default: async ({ params, request }) => {
		const { data } = Chosen.safeParse((await request.formData()).getAll("stop"));
		if (!data) return fail(400, { saved: false });
		await setEmailsOff(params.token, data);
		return { saved: true };
	}
};
