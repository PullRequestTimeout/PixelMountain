<script lang="ts">
	import { cookieBanner } from "$lib/stores/uiStore";
	import { onMount } from "svelte";

	onMount(() => {
		if (
			!localStorage.getItem("cookieBannerAccepted") ||
			localStorage.getItem("cookieBannerAccepted") === "false"
		) {
			cookieBanner.set(true);
		}
	});

	function hideCookieBanner() {
		cookieBanner.set(false);
		localStorage.setItem("cookieBannerAccepted", "true");
	}

	// While the banner shows, --cookie-space on <html> reserves room for it at the bottom of the page
	// (footer padding, scroll padding, the home corners) so it never covers anything
	let height = $state(0);
	$effect(() => {
		const root = document.documentElement;
		if ($cookieBanner && height) root.style.setProperty("--cookie-space", `${height + 16}px`);
		else root.style.removeProperty("--cookie-space");
	});
</script>

{#if $cookieBanner}
	<div class="cookie-banner" role="region" aria-label="Cookie notice" bind:offsetHeight={height}>
		<p>This website uses cookies to ensure you get the best experience on our website</p>
		<button class="btn" onclick={hideCookieBanner}>Got it</button>
	</div>
{/if}

<style>
	.cookie-banner {
		position: fixed;
		z-index: 200;
		right: var(--gutter);
		bottom: 16px;
		left: var(--gutter);
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		max-width: 640px;
		margin-left: auto;
		padding: 14px 14px 14px 20px;
		font-size: 15px;
		color: var(--ink);
		background: color-mix(in srgb, var(--bg-2) 85%, transparent);
		backdrop-filter: blur(6px);
		border: 1px solid var(--line);
		border-radius: 4px;
	}

	.btn {
		flex: none;
	}
</style>
