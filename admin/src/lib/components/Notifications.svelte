<script lang="ts">
	import { onMount } from "svelte";
	import { invalidate } from "$app/navigation";
	import { toast } from "svelte-sonner";

	// Turns notifications on or off for the device it's shown on
	// `prompt` only shows it where they could be on but aren't
	let { publicKey, prompt = false }: { publicKey: string | null; prompt?: boolean } = $props();
	let offered = $state(false);

	let status = $state<"checking" | "unsupported" | "blocked" | "off" | "on">("checking");
	let busy = $state(false);

	async function current() {
		const registration = await navigator.serviceWorker.getRegistration("/");
		return (await registration?.pushManager.getSubscription()) ?? null;
	}

	onMount(async () => {
		// On iPhones this only exists once the admin is on the Home Screen
		if (
			!("serviceWorker" in navigator) ||
			!("PushManager" in window) ||
			!("Notification" in window)
		)
			return (status = "unsupported");
		if (Notification.permission === "denied") return (status = "blocked");
		status = (await current()) ? "on" : "off";
		offered = status === "off" && !!publicKey;
	});

	async function send(body: object) {
		const response = await fetch("/api/push", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body)
		});
		// Signed out since the page opened
		if (response.redirected) location.reload();
		if (!response.ok) throw new Error("Not saved");
	}

	async function attempt(work: () => Promise<void>, problem: string) {
		busy = true;
		try {
			await work();
		} catch {
			toast.error(problem);
		}
		busy = false;
	}

	const turnOn = () =>
		attempt(async () => {
			const permission = await Notification.requestPermission();
			if (permission !== "granted") {
				if (permission === "denied") status = "blocked";
				return;
			}
			await navigator.serviceWorker.register("/push.js");
			const { pushManager } = await navigator.serviceWorker.ready;
			// One made with an older key can't be used
			await (await pushManager.getSubscription())?.unsubscribe();
			const subscription = await pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: publicKey!
			});
			const { endpoint, keys } = subscription.toJSON();
			try {
				await send({ do: "on", endpoint, keys });
			} catch (problem) {
				await subscription.unsubscribe();
				throw problem;
			}
			status = "on";
			toast.success("Notifications are on");
		}, "Notifications didn't turn on. Please try again.");

	const turnOff = () =>
		attempt(async () => {
			const subscription = await current();
			if (subscription) {
				await send({ do: "off", endpoint: subscription.endpoint });
				await subscription.unsubscribe();
			}
			status = "off";
			toast.success("Notifications are off");
		}, "Notifications didn't turn off. Please try again.");

	const test = () =>
		attempt(async () => {
			try {
				await send({ do: "test" });
			} finally {
				// It's under the bell even if it didn't reach a device
				await invalidate("admin:notifications");
			}
			toast.success("Sent to your devices");
		}, "The test didn't arrive. Turn notifications off and on, then try again.");
</script>

{#if !prompt || offered}<section class="panel" aria-labelledby="notifications">
		<div class="panel-head">
			<h2 id="notifications" class="panel-title">Notifications on this device</h2>
		</div>
		<div class="body">
			{#if !publicKey}
				<p class="mute">Not set up yet. Everything still shows under the bell.</p>
			{:else if status === "unsupported"}
				<p>
					On an iPhone, open this page in Safari, tap Share, then Add to Home Screen. Open it from
					there to turn notifications on.
				</p>
			{:else if status === "blocked"}
				<p>Notifications are blocked for this site. Allow them in your browser's settings.</p>
			{:else if status === "off"}
				<p>Hear about finished forms, and get asked before a reminder goes to a client.</p>
				<button type="button" class="btn" disabled={busy} onclick={turnOn}>
					Turn on notifications
				</button>
			{:else if status === "on"}
				<p>On. You'll hear about finished forms, and be asked before any reminder goes out.</p>
				<button type="button" class="btn btn--line" disabled={busy} onclick={test}>
					Send a test
				</button>
				<button type="button" class="lnk" disabled={busy} onclick={turnOff}>Turn off</button>
			{/if}
		</div>
	</section>{/if}

<style>
	.body {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
		min-height: 48px;
		padding-bottom: 12px;
	}

	p {
		flex: 1 1 280px;
	}

	.btn:disabled,
	.lnk:disabled {
		opacity: 0.6;
	}
</style>
