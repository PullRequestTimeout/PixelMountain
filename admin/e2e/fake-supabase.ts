// Stands in for Supabase in the browser tests, so they never touch the real project. Accounts are made
// as they sign in, and the start of the email sets one up: "ready" has two-factor, "stale" has too and
// its codes count as 13 hours old, "earlier" signed in with a code 11 minutes ago, and "stranger" isn't the owner. Tables are a real Postgres in memory
// with the real migrations, so the access rules and checks are the live ones.
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createServer } from "node:http";
import { createDatabase } from "../tests/local-database.ts";
import { answer } from "./fake-rest.ts";

const PORT = 5199;
// Every account but a stranger's counts as the owner, because the database allows only one
const OWNER = randomUUID();
const db = await createDatabase();
await db.query("insert into private.owner (user_id) values ($1)", [OWNER]);
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test", alg: "ES256", use: "sig" };

type Factor = { id: string; factor_type: string; status: string; friendly_name: string };
type User = { id: string; email: string; aud: string; factors: Factor[] };
type Session = { user: User; amr: { method: string; timestamp: number }[]; aal: string };
const users = new Map<string, User>();
const sessions = new Map<string, Session>();
const emails: object[] = [];
const answers = new Map<string, object>();
const passwords = new Map<string, string>();
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const seconds = () => Math.floor(Date.now() / 1000);
const newFactor = (status: string): Factor => ({
	id: randomUUID(),
	factor_type: "totp",
	status,
	friendly_name: "Authenticator app"
});

function tokens(id: string) {
	const { user, amr, aal } = sessions.get(id)!;
	const body = `${encode({ alg: "ES256", kid: "test", typ: "JWT" })}.${encode({
		sub: user.id,
		email: user.email,
		role: "authenticated",
		session_id: id,
		exp: seconds() + 3600,
		aal,
		amr
	})}`;
	const signature = sign("sha256", Buffer.from(body), {
		key: privateKey,
		dsaEncoding: "ieee-p1363"
	}).toString("base64url");
	return {
		access_token: `${body}.${signature}`,
		refresh_token: id,
		token_type: "bearer",
		expires_in: 3600,
		user
	};
}

createServer(async (req, res) => {
	let raw = "";
	for await (const chunk of req) raw += chunk;
	const body = raw ? JSON.parse(raw) : {};
	const { pathname, searchParams } = new URL(req.url!, "http://localhost");
	const reply = (status: number, value?: object) => {
		res.writeHead(status, { "content-type": "application/json" });
		res.end(value === undefined ? undefined : JSON.stringify(value));
	};
	const refuse = (status: number, code: string) =>
		reply(status, { code, error_code: code, msg: code });

	if (pathname === "/") return reply(200, {});
	// Resend's part: keeps emails for the tests to read
	if (pathname === "/emails" && req.method === "POST") {
		emails.push(body);
		return reply(200, { id: randomUUID() });
	}
	// Jacob's own mailbox. Letters are kept with the emails, but `to` is one address
	if (pathname === "/mailbox/send") {
		emails.push({ ...body, to: [body.to], mailbox: true });
		return reply(200, { id: `<${randomUUID()}@test>` });
	}
	// Clients' sites, and everyone the site checks ask about them. A test says what each address answers
	if (pathname === "/test/answers") {
		for (const [key, value] of Object.entries(body)) answers.set(key, value as object);
		return reply(200, {});
	}
	if (pathname.startsWith("/sites/")) {
		const found = answers.get(`${pathname.slice(7)} ${body[0]}`);
		return found === undefined ? reply(404, {}) : reply(200, found);
	}
	if (pathname === "/emails") return reply(200, emails);
	// Makes a form look as if it was sent days ago
	if (pathname === "/test/age") {
		await db.query(
			`update form_requests set sent_at = sent_at - $2::interval,
			 last_reminder_at = last_reminder_at - $2::interval,
			 reminder_snoozed_at = reminder_snoozed_at - $2::interval where id = $1`,
			[body.form, `${body.days} days`]
		);
		await db.query(
			`update clients set last_auto_message_at = last_auto_message_at - $2::interval
			 where id = (select client_id from projects p join form_requests f on f.project_id = p.id where f.id = $1)`,
			[body.form, `${body.days} days`]
		);
		return reply(200, {});
	}
	// For what only a job, or time passing, would do. Tests share the database, so change only your own rows
	if (pathname === "/test/sql") return reply(200, (await db.query(body.sql, body.values)).rows);
	if (pathname === "/auth/v1/.well-known/jwks.json") return reply(200, { keys: [jwk] });
	// A reset email. The link's code is kept for the test to use
	if (pathname === "/auth/v1/recover") {
		emails.push({ to: body.email, reset: searchParams.get("redirect_to") });
		return reply(200, {});
	}
	if (pathname === "/auth/v1/token" && searchParams.get("grant_type") === "pkce") {
		const user = users.get(body.auth_code);
		if (!user || !body.code_verifier) return refuse(400, "flow_state_not_found");
		const id = randomUUID();
		sessions.set(id, { user, aal: "aal1", amr: [{ method: "recovery", timestamp: seconds() }] });
		return reply(200, tokens(id));
	}
	// Everything the database holds about logins, to check that nothing readable reached it
	if (pathname === "/test/dump") {
		const dump: Record<string, unknown> = {};
		for (const t of [
			"credentials",
			"vault_key",
			"form_answers",
			"form_requests",
			"activity",
			"notifications",
			"project_items"
		])
			dump[t] = (await db.query(`select * from ${t}`)).rows;
		return reply(200, dump);
	}
	if (pathname === "/auth/v1/token") {
		if (body.password !== (passwords.get(body.email) ?? "right password"))
			return refuse(400, "invalid_credentials");
		let user = users.get(body.email);
		if (!user) {
			const ready = /^(ready|stale|stranger|earlier)/.test(body.email);
			user = {
				id: randomUUID(),
				email: body.email,
				aud: "authenticated",
				factors: ready ? [newFactor("verified")] : []
			};
			users.set(body.email, user);
		}
		const id = randomUUID();
		sessions.set(id, { user, aal: "aal1", amr: [{ method: "password", timestamp: seconds() }] });
		return reply(200, tokens(id));
	}

	// The key that bypasses the rules, for client form links
	if (pathname.startsWith("/rest/v1/") && req.headers.apikey === "test-secret") {
		const { status, value } = await answer(db, "service_role", {}, req, searchParams, body);
		return reply(status, value);
	}

	const claims = req.headers.authorization?.split(".")[1];
	const id = claims && JSON.parse(Buffer.from(claims, "base64url").toString()).session_id;
	const session = sessions.get(id);
	if (!session) return refuse(403, "session_not_found");
	const { user } = session;

	if (pathname === "/auth/v1/user" && req.method === "PUT") {
		if (session.aal !== "aal2") return refuse(401, "insufficient_aal");
		if (body.password === "right password") return refuse(422, "same_password");
		passwords.set(user.email, body.password);
		return reply(200, user);
	}
	if (pathname === "/auth/v1/user") return reply(200, user);
	if (pathname === "/auth/v1/logout") {
		for (const [key, other] of sessions)
			if (
				searchParams.get("scope") === "others"
					? key !== id && other.user === user
					: key === id || (searchParams.get("scope") === "global" && other.user === user)
			)
				sessions.delete(key);
		return reply(204);
	}
	if (pathname.startsWith("/rest/v1/")) {
		const sub = user.email.startsWith("stranger") ? user.id : OWNER;
		const { status, value } = await answer(
			db,
			"authenticated",
			{ sub, aal: session.aal },
			req,
			searchParams,
			body
		);
		return reply(status, value);
	}
	if (pathname === "/auth/v1/factors") {
		const factor = newFactor("unverified");
		user.factors.push(factor);
		const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1h3v3H1zM5 5h3v3H5z"/></svg>`;
		return reply(200, {
			...factor,
			type: "totp",
			totp: { qr_code: qr, secret: "TESTSECRET", uri: "" }
		});
	}
	const [, factorId, step] = pathname.match(/^\/auth\/v1\/factors\/([^/]+)\/?(\w*)$/) ?? [];
	const factor = user.factors.find((f) => f.id === factorId);
	if (!factor) return refuse(404, "mfa_factor_not_found");
	if (step === "challenge")
		return reply(200, { id: randomUUID(), type: "totp", expires_at: seconds() + 300 });
	if (step === "verify") {
		if (body.code !== "123456") return refuse(422, "mfa_verification_failed");
		factor.status = "verified";
		session.aal = "aal2";
		// Only the first of an "earlier" account's codes is old
		const first = !session.amr.some((a) => a.method === "totp");
		const age = user.email.startsWith("stale")
			? 13 * 3600
			: user.email.startsWith("earlier") && first
				? 11 * 60
				: 0;
		session.amr.push({ method: "totp", timestamp: seconds() - age });
		return reply(200, tokens(id));
	}
	user.factors = user.factors.filter((f) => f !== factor);
	reply(200, { id: factorId });
}).listen(PORT);
