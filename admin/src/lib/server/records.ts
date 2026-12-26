// Reads and writes clients and projects as the signed-in owner, so the database rules apply.
import type { SupabaseClient } from "@supabase/supabase-js";
import { error, fail } from "@sveltejs/kit";
import { z } from "zod";
import { formatPhone } from "#lib/phone.ts";
import { startingItems, type Package, type Stage } from "#lib/projects.ts";

type Result<T> = { data: T; error: { code: string } | null };

// The row or rows, or an error page. Only the code is logged: messages can quote client details
export function must<T>({ data, error: problem }: Result<T>): NonNullable<T> {
	if (problem) {
		console.error("Database request failed:", problem.code);
		error(500, "Couldn't reach the database. Please try again.");
	}
	if (data === null) error(404, "Not found");
	return data as NonNullable<T>;
}

// For writes: what to show beside the form, or null if it worked
export function refused(...results: { error: { code: string } | null }[]) {
	const problem = results.find((r) => r.error)?.error;
	if (!problem) return null;
	console.error("Saving failed:", problem.code);
	return fail(500, { problem: "That didn't save. Please try again." });
}

const GONE = "This isn't here any more. Refresh the page.";

// The same for a change to one row, which also has to still exist
export function unsaved({ data, error: problem }: Result<unknown[] | null>) {
	return refused({ error: problem }) ?? (data?.length ? null : fail(404, { problem: GONE }));
}

// Checks a form against a schema. The first problem is the one shown
export async function read<T extends z.ZodType>(request: Request, schema: T) {
	const parsed = schema.safeParse(Object.fromEntries(await request.formData()));
	return parsed.success
		? { fields: parsed.data, invalid: null }
		: { fields: null, invalid: fail(400, { problem: parsed.error.issues[0].message }) };
}

export const required = (message: string, max = 200) =>
	z.string(message).trim().min(1, message).max(max, `Keep it under ${max} characters.`);
export const optional = (max: number) =>
	z.string().trim().max(max, `Keep it under ${max} characters.`).default("");
export const blankIsNull = (value: string) => value || null;

export const contactFields = {
	email: z
		.union([z.literal(""), z.email("That email doesn't look right.").max(320)])
		.default("")
		.transform(blankIsNull),
	phone: optional(40).transform(formatPhone).transform(blankIsNull)
};

type Log = { client_id?: string; project_id?: string; kind: string; detail?: object };

// The change itself has been saved by now, so a missing log line is noted rather than shown
export async function record(supabase: SupabaseClient, ...entries: Log[]) {
	if (!entries.length) return;
	// Rows sent together must all have the same columns
	const rows = entries.map((entry) => ({
		client_id: null,
		project_id: null,
		detail: {},
		...entry
	}));
	const { error: problem } = await supabase.from("activity").insert(rows);
	if (problem) console.error("Couldn't add to the log:", problem.code);
}

type NewProject = {
	client_id: string;
	name: string;
	package: Package;
	stage: Stage;
	known: object;
};

// Returns its id, or null after undoing whatever was saved
export async function addProject(supabase: SupabaseClient, project: NewProject) {
	const added = await supabase.from("projects").insert(project).select("id").single();
	if (refused(added)) return null;
	const project_id: string = added.data!.id;
	const items = startingItems(project.package, project.stage).map((item) => ({
		...item,
		project_id
	}));
	if (items.length && refused(await supabase.from("project_items").insert(items))) {
		await supabase.from("projects").delete().eq("id", project_id);
		return null;
	}
	await record(supabase, { client_id: project.client_id, project_id, kind: "project_added" });
	return project_id;
}
