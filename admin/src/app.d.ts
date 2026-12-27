import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Access } from "#lib/server/access.ts";

declare global {
	namespace App {
		interface Locals {
			// Acts as the signed-in visitor, so the database rules apply
			supabase: SupabaseClient;
			user: User | null;
			access: Access;
			// Entered a two-factor code in the last few minutes. The vault and password changes need it
			confirmed: boolean;
		}
	}
}

export {};
