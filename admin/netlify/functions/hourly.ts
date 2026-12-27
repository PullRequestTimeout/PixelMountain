// Netlify runs this every hour on the live site only. The work, and the business hours, are in the app
export default async () => {
	const { URL: site, JOB_SECRET: secret } = process.env;
	// Not set up yet
	if (!site || !secret) return;
	const run = async (body: object, seconds: number) => {
		const response = await fetch(`${site}/api/jobs`, {
			method: "POST",
			headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(seconds * 1000)
		});
		console.log("Hourly check:", response.status, response.ok ? await response.text() : "");
		if (!response.ok) throw new Error("The hourly check failed");
	};
	// First, so nobody who's just replied gets a reminder. The rest still runs if it fails
	await run({ do: "mail" }, 12).catch((problem) => console.error("Mail:", problem.name));
	await run({}, 16);
};

export const config = { schedule: "@hourly" };
