// Stands in for Supabase in the browser tests, so they never touch the real project. Accounts are made
// as they sign in, and the start of the email sets one up: "ready" has two-factor, "stale" has too and
// its codes count as 13 hours old, and "stranger" isn't the owner.
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createServer } from "node:http";

const PORT = 5199;
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test", alg: "ES256", use: "sig" };

type Factor = { id: string; factor_type: string; status: string; friendly_name: string };
type User = { id: string; email: string; aud: string; factors: Factor[] };
type Session = { user: User; amr: { method: string; timestamp: number }[]; aal: string };
const users = new Map<string, User>();
const sessions = new Map<string, Session>();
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
		res.end(value && JSON.stringify(value));
	};
	const refuse = (status: number, code: string) =>
		reply(status, { code, error_code: code, msg: code });

	if (pathname === "/") return reply(200, {});
	if (pathname === "/auth/v1/.well-known/jwks.json") return reply(200, { keys: [jwk] });
	if (pathname === "/auth/v1/token") {
		if (body.password !== "right password") return refuse(400, "invalid_credentials");
		let user = users.get(body.email);
		if (!user) {
			const ready = /^(ready|stale|stranger)/.test(body.email);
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

	const claims = req.headers.authorization?.split(".")[1];
	const id = claims && JSON.parse(Buffer.from(claims, "base64url").toString()).session_id;
	const session = sessions.get(id);
	if (!session) return refuse(403, "session_not_found");
	const { user } = session;

	if (pathname === "/auth/v1/user") return reply(200, user);
	if (pathname === "/auth/v1/logout") {
		for (const [key, other] of sessions)
			if (key === id || (searchParams.get("scope") === "global" && other.user === user))
				sessions.delete(key);
		return reply(204);
	}
	if (pathname === "/rest/v1/activity")
		return user.email.startsWith("stranger") || session.aal !== "aal2"
			? reply(403, { code: "42501", message: "row-level security" })
			: reply(201);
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
		const age = user.email.startsWith("stale") ? 13 * 3600 : 0;
		session.amr.push({ method: "totp", timestamp: seconds() - age });
		return reply(200, tokens(id));
	}
	user.factors = user.factors.filter((f) => f !== factor);
	reply(200, { id: factorId });
}).listen(PORT);
