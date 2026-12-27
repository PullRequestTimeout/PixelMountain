<script lang="ts">
	import { onMount } from "svelte";
	import { afterNavigate, invalidate } from "$app/navigation";
	import { toast } from "svelte-sonner";
	import { timeAgo } from "#lib/time.ts";
	import type { Notification } from "#lib/server/notifications.ts";
	import Icon from "./Icon.svelte";

	// The list of what's happened. Opening it marks everything in it as seen
	let { notifications }: { notifications: Notification[] } = $props();

	let list: HTMLElement;
	let title: HTMLElement;
	let clearing = $state(false);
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

	// Takes them off the list for good. Focus stays in the list, because the button that had it goes
	async function clear(which: { until: string } | { id: string }) {
		clearing = true;
		const response = await fetch("/api/notifications", {
			method: "DELETE",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(which)
		}).catch(() => null);
		if (response?.ok && !response.redirected) {
			await refresh();
			title.focus();
		} else toast.error("That didn't clear. Please try again.");
		clearing = false;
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

<button class="icon-btn" popovertarget="notification-list" aria-expanded={open}>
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
	<div class="head">
		<h2 id="notification-title" tabindex="-1" bind:this={title}>Notifications</h2>
		{#if notifications.length}
			<button
				type="button"
				class="all"
				disabled={clearing}
				onclick={() => clear({ until: notifications[0].created_at })}
			>
				Clear all
			</button>
		{/if}
	</div>
	{#if open}
		<ul>
			{#each notifications as { id, title, body, url, created_at } (id)}
				<li class={{ fresh: fresh.includes(id) }}>
					<a href={url} onclick={() => list.hidePopover()}>
						<span class="title-line">
							{title}{#if fresh.includes(id)}<span class="visually-hidden">{" "}(new)</span>{/if}
						</span>
						<span class="body">{body}</span>
						<time class="mute" datetime={created_at}>{timeAgo(new Date(created_at), now)}</time>
					</a>
					<button type="button" class="icon-btn" disabled={clearing} onclick={() => clear({ id })}>
						<Icon name="close" size="20" />
						<span class="visually-hidden">Clear {title}</span>
					</button>
				</li>
			{:else}
				<li class="mute empty">Nothing yet.</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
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

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 10px 20px;
	}

	.all {
		min-height: 44px;
		font-size: 15px;
		font-weight: 500;
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 4px;
	}

	h2:focus {
		outline: none;
	}

	h2 {
		font-size: 22px;
		letter-spacing: -0.02em;
	}

	li {
		display: flex;
		align-items: start;
		border-top: 1px solid var(--line);
	}

	li a {
		flex: 1;
		min-width: 0;
	}

	li .icon-btn {
		margin: 6px 8px 0 0;
		color: var(--mute);
	}

	a,
	.empty {
		display: grid;
		gap: 2px;
		padding: 14px 8px 14px 20px;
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
		.all:hover {
			text-decoration-color: currentColor;
		}

		a:hover .title-line {
			color: var(--link);
		}
	}
</style>
