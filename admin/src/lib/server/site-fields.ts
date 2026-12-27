// Checks a site's details when it's added or changed
import { z } from "zod";
import { readDomain } from "./domain.ts";
import { blankIsNull, required } from "./records.ts";

// "www." is kept, because it can be a different address. Only the home page is ever checked
function readSite(text: string, { addIssue }: z.RefinementCtx) {
	const domain = readDomain(text);
	if (!domain) {
		addIssue({ code: "custom", message: "That address doesn't look right. Try example.com" });
		return z.NEVER;
	}
	return `https://${/^(https?:\/\/)?www\./i.test(text.trim()) ? "www." : ""}${domain}`;
}
// Accepts a pasted GitHub link
function readRepo(text: string, { addIssue }: z.RefinementCtx) {
	const repo = text
		.trim()
		.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
		.replace(/(\.git)?\/?$/, "");
	if (!repo || /^(?!\.)[\w.-]{1,100}\/(?!\.)[\w.-]{1,100}$/.test(repo)) return repo;
	addIssue({ code: "custom", message: "Write the repository like owner/name." });
	return z.NEVER;
}

export const SiteFields = z.object({
	url: required("Add the site's address.", 300).transform(readSite),
	client_id: z
		.union([z.literal(""), z.uuid()])
		.default("")
		.transform(blankIsNull),
	repo: z.string().max(300).default("").transform(readRepo),
	send_reports: z
		.enum(["yes", "no"])
		.default("no")
		.transform((answer) => answer === "yes")
});

export const TAKEN = "That site is already on the list.";
