import { run } from "../lib.ts";

// Netlify runs this every hour on the live site only. The work, and the business hours, are in the app
export default async () => {
	// First, so nobody who's just replied gets a reminder. The rest still runs if it fails
	await run("Mail", { do: "mail" }, 12).catch((problem) => console.error("Mail:", problem.name));
	await run("Hourly check", {}, 16);
};

export const config = { schedule: "@hourly" };
