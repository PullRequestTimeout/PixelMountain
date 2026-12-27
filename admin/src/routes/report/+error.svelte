<script lang="ts">
	import { page } from "$app/state";
	import Logo from "#lib/components/Logo.svelte";

	const gone = $derived(page.status === 404);
</script>

<svelte:head><title>Pixel Mountain</title></svelte:head>

<main>
	<Logo scale={0.5} />
	<h1 class="h2">{gone ? "This link isn't working" : "Something went wrong"}</h1>
	<p class="lede">
		{#if gone}
			The report isn't here any more. Reply to Jacob's email if you'd like a copy.
		{:else}
			Please try again in a few minutes.
		{/if}
	</p>
</main>

<style>
	main {
		display: grid;
		justify-items: start;
		gap: 24px;
		max-width: 640px;
		margin-inline: auto;
		padding: 24px var(--gutter);
	}

	h1 {
		margin-top: clamp(32px, 9vh, 88px);
	}
</style>
