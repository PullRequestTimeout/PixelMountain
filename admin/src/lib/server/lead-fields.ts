// What the lead pages accept
import { z } from "zod";
import { BASES } from "#lib/leads.ts";
import { keysOf } from "#lib/projects.ts";
import { dayIn } from "#lib/time.ts";
import { contactFields, optional, required } from "./records.ts";

export const Who = z.object({
	business: optional(200),
	name: required("Add their name."),
	...contactFields
});

// The questions change with the reason, so what isn't asked comes back empty
export const Why = z.object({
	basis: z.enum(keysOf(BASES), "Choose why you can write to them."),
	basis_on: z
		.union([z.literal(""), z.iso.date("That date doesn't look right.")])
		.default("")
		.transform((day) => day || dayIn(new Date()))
		.refine((day) => day <= dayIn(new Date()), "That date is still to come."),
	found: optional(500),
	referrer: optional(200)
});
