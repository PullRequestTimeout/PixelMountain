// The server's side of the vault. It only ever handles encrypted text: src/lib/vault.ts, which runs in
// browsers, is the only thing that can read it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { COLLECT_LOGINS } from "$app/env/private";
import { deviceName } from "#lib/device.ts";
import { announce } from "./notifications.ts";
import type { Notice } from "./push.ts";

// Off until the vault has had an independent review
export const collecting = COLLECT_LOGINS === "on";

export const KEEP_DAYS = 30;

const SEALED =
	/^-----BEGIN AGE ENCRYPTED FILE-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END AGE ENCRYPTED FILE-----\s*$/;
export const isSealed = (text: string) => text.length < 20_000 && SEALED.test(text);
// Post-quantum keys are about 2,000 characters
export const isRecipient = (text: string) => /^age1[a-z\d]{50,4000}$/.test(text);

// The public half of Jacob's key, which can only encrypt
export async function loadRecipient(database: SupabaseClient): Promise<string | null> {
	const { data, error } = await database.from("vault_key").select("recipient").maybeSingle();
	if (error) console.error("Couldn't load the vault's key:", error.code);
	return data?.recipient ?? null;
}

type Opened = { sealed: string; wrappedIdentity: string };

// Noted in the log before it's handed over, and refused if it can't be
export async function openLogin(
	database: SupabaseClient,
	id: string,
	agent: string,
	now: Date,
	push: (notice: Notice) => Promise<number>
): Promise<Opened | null> {
	const [login, key] = await Promise.all([
		database
			.from("credentials")
			.select("label, ciphertext, expires_at, project_id, project:projects(client_id)")
			.eq("id", id)
			.maybeSingle()
			.overrideTypes<
				{
					label: string;
					ciphertext: string;
					expires_at: string;
					project_id: string;
					project: { client_id: string };
				},
				{ merge: false }
			>(),
		database.from("vault_key").select("wrapped_identity").maybeSingle()
	]);
	if (login.error || key.error) {
		console.error("Couldn't load a login:", login.error?.code ?? key.error?.code);
		return null;
	}
	if (!login.data || !key.data || new Date(login.data.expires_at) <= now) return null;
	const { label, project_id, project, ciphertext } = login.data;
	const device = deviceName(agent);
	const { error } = await database.from("activity").insert({
		client_id: project.client_id,
		project_id,
		kind: "login_opened",
		detail: { label, device: agent.slice(0, 300) }
	});
	if (error) {
		console.error("Opening a login couldn't be recorded:", error.code);
		return null;
	}
	await announce(
		database,
		{
			key: `login:${id}:${now.getTime()}`,
			client_id: project.client_id,
			title: "A client's login was opened",
			body: `${device}. If this wasn't you, tap to sign out everywhere.`,
			url: "/account"
		},
		push
	);
	return { sealed: ciphertext, wrappedIdentity: key.data.wrapped_identity };
}

// Run every hour, at any time of day
export async function deleteExpiredLogins(database: SupabaseClient, now: Date): Promise<boolean> {
	const { error } = await database
		.from("credentials")
		.delete()
		.lte("expires_at", now.toISOString());
	if (error) console.error("Couldn't delete expired logins:", error.code);
	return !error;
}
