import { VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY } from "$app/env/private";
import type { PushKeys } from "./push.ts";

// Null until notifications have been set up
export const pushKeys: PushKeys | null =
	VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY
		? { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY }
		: null;
