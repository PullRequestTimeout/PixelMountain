// Netlify runs this every hour on the live site only. The work, and the business hours, are in the app
export default async () => {
	const { URL: site, JOB_SECRET: secret } = process.env;
	// Not set up yet
	if (!site || !secret) return;
	const response = await fetch(`${site}/api/jobs`, {
		method: "POST",
		headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
		body: "{}"
	});
	console.log("Hourly check:", response.status, response.ok ? await response.text() : "");
	if (!response.ok) throw new Error("The hourly check failed");
};

export const config = { schedule: "@hourly" };
