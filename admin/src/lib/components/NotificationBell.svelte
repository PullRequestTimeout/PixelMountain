<script lang="ts">
	import { onMount } from "svelte";
	import { afterNavigate, invalidate } from "$app/navigation";
	import { timeAgo } from "#lib/time.ts";
	import type { Notification } from "#lib/server/notifications.ts";
	import Icon from "./Icon.svelte";

	// The list of what's happened. Opening it marks everything in it as seen
	let { notifications }: { notifications: Notification[] } = $props();

	let list: HTMLElement;
	let open = $state(false);
	let now = $state(new Date());
	// Which were new when it was opened, so they still stand out once they're marked
	let fresh = $state<string[]>([]);
	const unseen = $derived(notifications.filter((n) => !n.seen_at));

	const refresh = () => invalidate("admin:notifications");

	async function mark(which: { until: string } | { url: string }) {
		const response = await fetch("/api/notifications", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(which)
		}).catch(() => null);
		// If it didn't save, the badge stays and the next look tries again
		if (response?.ok && !response.redirected) await refresh();
	}

	function toggled(event: ToggleEvent) {
		open = event.newState === "open";
		now = new Date();
		fresh = open ? unseen.map((n) => n.id) : [];
		if (fresh.length) mark({ until: unseen[0].created_at });
	}

	// Going straight to the page, from the phone or from Today, counts as seeing it
	afterNavigate(({ to }) => {
		const url = to?.url.pathname;
		if (url && unseen.some((n) => n.url === url)) mark({ url });
	});

	// The number on the app's icon, where there is one
	$effect(() => {
		const count = unseen.length;
		if (!("setAppBadge" in navigator)) return;
		(count ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
	});

	onMount(() => {
		// One can arrive while this page is open, or while it's in the background
		const returned = () => document.visibilityState === "visible" && refresh();
		document.addEventListener("visibilitychange", returned);
		navigator.serviceWorker?.addEventListener("message", refresh);
		return () => {
			document.removeEventListener("visibilitychange", returned);
			navigator.serviceWorker?.removeEventListener("message", refresh);
		};
	});
</script>

<button class="bell" popovertarget="notification-list">
	<Icon name="bell" size="24" />
	<span class="visually-hidden">
		Notifications{unseen.length ? `, ${unseen.length} new` : ""}
	</span>
	{#if unseen.length}
		<span class="badge" aria-hidden="true">{unseen.length > 9 ? "9+" : unseen.length}</span>
	{/if}
</button>

<section
	id="notification-list"
	popover
	aria-labelledby="notification-title"
	bind:this={list}
	ontoggle={toggled}
>
	<h2 id="notification-title">Notifications</h2>
	{#if open}
		<ul>
			{#each notifications as { id, title, body, url, created_at } (id)}
				<li>
					<a href={url} class={{ fresh: fresh.includes(id) }} onclick={() => list.hidePopover()}>
						<span class="title-line">
							{title}{#if fresh.includes(id)}<span class="visually-hidden">{" "}(new)</span>{/if}
						</span>
						<span class="body">{body}</span>
						<time class="mute" datetime={created_at}>{timeAgo(new Date(created_at), now)}</time>
					</a>
				</li>
			{:else}
				<li class="mute empty">Nothing yet.</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.bell {
		position: relative;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
	}

	.badge {
		position: absolute;
		top: 2px;
		right: 0;
		display: grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		font-size: 12px;
		font-weight: 700;
		line-height: 1;
		color: #fff;
		background: #c9262b;
		border-radius: 10px;
	}

	section {
		inset: 76px var(--gutter) auto auto;
		width: min(400px, calc(100vw - 2 * var(--gutter)));
		max-height: min(600px, calc(100dvh - 160px));
		overflow-y: auto;
		overscroll-behavior: contain;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		overflow-wrap: anywhere;
	}

	h2 {
		padding: 20px 20px 12px;
		font-size: 22px;
		letter-spacing: -0.02em;
	}

	li {
		border-top: 1px solid var(--line);
	}

	a,
	.empty {
		display: grid;
		gap: 2px;
		padding: 14px 20px;
	}

	.title-line {
		font-weight: 500;
	}

	.fresh {
		box-shadow: inset 3px 0 0 var(--brand);
		background: var(--bg);
	}

	.fresh .title-line {
		font-weight: 700;
	}

	.body {
		font-size: 15px;
	}

	time {
		font-size: 14px;
	}

	a:focus-visible {
		outline-offset: -3px;
	}

	@media (hover: hover) {
		a:hover .title-line {
			color: var(--link);
		}
	}
</style>
