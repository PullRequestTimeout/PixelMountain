// Asks the live site to do one of its scheduled jobs. The work itself is in the app, at /api/jobs
export async function run(name: string, body: object, seconds: number) {
	const { URL: site, JOB_SECRET: secret } = process.env;
	// Not set up yet
	if (!site || !secret) return;
	const response = await fetch(`${site}/api/jobs`, {
		method: "POST",
		headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(seconds * 1000)
	});
	console.log(`${name}:`, response.status, response.ok ? await response.text() : "");
	if (!response.ok) throw new Error(`${name} failed`);
}
