<script lang="ts">
	import { page } from "$app/state";
	import { goto } from "$app/navigation";
	import { onMount } from "svelte";

	let count = $state(5);

	// Missing pages send people home after a short countdown
	onMount(() => {
		if (page.status !== 404) return;
		const interval = setInterval(() => {
			count--;
			if (count === 0) {
				clearInterval(interval);
				goto("/");
			}
		}, 1000);
		return () => clearInterval(interval);
	});
</script>

<svelte:head>
	<title>{page.status} | Pixel Mountain Creative</title>
</svelte:head>

<main class="wrap">
	<p class="label mute" data-rise style="--i: 0">Error {page.status}</p>
	<h1 class="page-title" data-rise style="--i: 1">
		{page.status === 404 ? "Page not found" : "Something went wrong"}
	</h1>
	<p class="lede" data-rise style="--i: 2">
		{#if page.status === 404}
			Redirecting you home in {count}…
		{:else}
			{page.error?.message ?? "Please try again in a moment."}
		{/if}
	</p>
	<a class="btn" href="/" data-rise style="--i: 3">
		Home
		<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
			<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
		</svg>
	</a>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-start;
		gap: 24px;
		min-height: 100svh;
		padding-top: 120px;
		padding-bottom: 80px;
	}

	.lede {
		color: var(--ink-2);
	}
</style>
