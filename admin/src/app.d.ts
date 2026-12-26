import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Access } from "#lib/server/access.ts";

declare global {
	namespace App {
		interface Locals {
			// Acts as the signed-in visitor, so the database rules apply
			supabase: SupabaseClient;
			user: User | null;
			access: Access;
		}
	}
}

export {};
