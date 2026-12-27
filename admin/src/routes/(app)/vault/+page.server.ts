import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";
import { confirmAgain } from "#lib/server/auth.ts";
import { must, read, record, refused, unsaved } from "#lib/server/records.ts";
import { collecting } from "#lib/server/vault-store.ts";
import type { Actions, PageServerLoad } from "./$types";

type Row = {
	id: string;
	label: string;
	created_at: string;
	expires_at: string;
	project: { id: string; name: string; client: { name: string } };
	request: { contact: { name: string; phone: string | null } | null } | null;
};

export const load: PageServerLoad = async ({ locals: { supabase, confirmed } }) => {
	const empty = { confirmed, collecting, ready: false, logins: [] as Row[] };
	if (!confirmed) return empty;
	const [key, logins] = await Promise.all([
		supabase.from("vault_key").select("created_at"),
		// Never the encrypted text, which is only handed over when one is opened
		supabase
			.from("credentials")
			.select(
				`id, label, created_at, expires_at, project:projects(id, name, client:clients(name)),
				request:form_requests(contact:contacts(name, phone))`
			)
			.order("created_at", { ascending: false })
			.overrideTypes<Row[], { merge: false }>()
	]);
	const now = new Date();
	return {
		...empty,
		ready: must(key).length > 0,
		logins: must(logins).filter((l) => new Date(l.expires_at) > now)
	};
};

const LoginId = z.object({ login: z.uuid() });
const AGAIN = "It's been a while since your last code. Reload the page and enter a new one.";

export const actions: Actions = {
	code: async (event) => {
		const problem = await confirmAgain(event);
		if (problem) return fail(400, { problem, deleted: null });
		redirect(303, "/vault");
	},

	remove: async ({ request, locals: { supabase } }) => {
		const { fields, invalid } = await read(request, LoginId);
		if (invalid) return invalid;
		const removed = await supabase
			.from("credentials")
			.delete()
			.eq("id", fields.login)
			.select("label, project_id, request_id");
		const problem = unsaved(removed);
		if (problem) return problem;
		const [{ label, project_id, request_id }] = removed.data!;
		const { data: project } = await supabase
			.from("projects")
			.select("client_id")
			.eq("id", project_id)
			.maybeSingle();
		await record(supabase, {
			client_id: project?.client_id,
			project_id,
			kind: "login_deleted",
			detail: { label }
		});
		const { data: from } = await supabase
			.from("form_requests")
			.select("contact:contacts(name, phone)")
			.eq("id", request_id)
			.maybeSingle()
			.overrideTypes<Row["request"], { merge: false }>();
		// Who to ask to change the password
		return { deleted: from?.contact ?? null };
	},

	// For when the passphrase and the recovery key are both lost, or someone else may have them
	startOver: async ({ locals: { supabase, confirmed } }) => {
		if (!confirmed) return fail(403, { problem: AGAIN });
		const problem =
			// Every one of them. The API won't delete without a filter
			refused(
				await supabase.from("credentials").delete().lte("created_at", new Date().toISOString())
			) ?? refused(await supabase.from("vault_key").delete().eq("id", true));
		if (problem) return problem;
		await record(supabase, { kind: "vault_deleted" });
	}
};
