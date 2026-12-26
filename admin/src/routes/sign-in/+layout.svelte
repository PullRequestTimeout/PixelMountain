<script lang="ts">
	import type { Snippet } from "svelte";
	import Logo from "#lib/components/Logo.svelte";
	import ThemeToggle from "#lib/components/ThemeToggle.svelte";

	let { children }: { children?: Snippet } = $props();
</script>

<div class="page">
	<header>
		<Logo scale={0.55} />
		<ThemeToggle />
	</header>
	<main>{@render children?.()}</main>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		padding: 20px var(--gutter) 40px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	main {
		display: grid;
		gap: 28px;
		width: 100%;
		max-width: 420px;
		margin-block: auto;
	}

	main :global(form) {
		display: grid;
		gap: 24px;
		justify-items: start;
	}

	main :global(.field) {
		width: 100%;
	}

	main :global(.problem:empty) {
		display: none;
	}
</style>
