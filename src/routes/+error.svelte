<script lang="ts">
	import { page } from "$app/state";

	// A column of the status code, inspired by Estudio Bang's 404. The middle one sits between
	// "Pixel" and "Mountain." and the rest fade out with distance from it.
	const ROWS = 21;
	const MIDDLE = (ROWS - 1) / 2;
	const rows = Array.from({ length: ROWS }, (_, i) => Math.abs(i - MIDDLE));
</script>

<svelte:head>
	<title>{page.status} | Pixel Mountain Creative</title>
</svelte:head>

<main>
	<h1 class="visually-hidden">
		{page.status === 404 ? "Page not found" : "Something went wrong"} ({page.status})
	</h1>

	<div class="column" aria-hidden="true">
		{#each rows as distance}
			<span
				class="code"
				class:code--middle={distance === 0}
				style:--d={distance}
				style:--o={Math.max(0.05, 0.6 - distance * 0.07)}
			>
				{page.status}
				{#if distance === 0}
					<span class="flank flank--left">Pixel</span>
					<span class="flank flank--right">Mountain<b>.</b></span>
				{/if}
			</span>
		{/each}
	</div>

	<div class="corner corner--bl label" data-rise style="--i: 3">
		<p>{page.status === 404 ? "Page not found" : "Something went wrong"}</p>
		<p class="mute">
			{#if page.status === 404}
				It may have moved or no longer exists
			{:else}
				{page.error?.message ?? "Please try again in a moment."}
			{/if}
		</p>
	</div>

	<a class="btn corner corner--br" href="/" data-rise style="--i: 4">
		Home
		<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
			<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
		</svg>
	</a>
</main>

<style>
	main {
		position: relative;
		height: 100svh;
		overflow: hidden;
	}

	.column {
		position: absolute;
		top: 50%;
		left: 50%;
		display: flex;
		flex-direction: column;
		align-items: center;
		font-size: clamp(30px, 7vw, 96px);
		font-weight: 500;
		letter-spacing: -0.04em;
		line-height: 0.95;
		font-variant-numeric: tabular-nums;
		translate: -50% -50%;
	}

	.code {
		position: relative;
		color: var(--mute);
		opacity: var(--o);
		animation: code-in 1s var(--ease-out) both;
		animation-delay: calc(var(--d) * 45ms);
	}

	.code--middle {
		color: var(--ink);
		opacity: 1;
	}

	/* The wordmark either side of the middle code */
	.flank {
		position: absolute;
		top: 0;
		white-space: nowrap;
		letter-spacing: -0.03em;
		animation: flank-in 1.1s var(--ease-out) 0.35s both;
	}

	.flank--left {
		right: calc(100% + 0.28em);
		color: var(--mute);
		--from: 0.4em;
	}

	.flank--right {
		left: calc(100% + 0.28em);
		color: var(--ink);
		--from: -0.4em;
	}

	.flank b {
		font-weight: inherit;
		color: var(--accent);
	}

	@keyframes code-in {
		from {
			opacity: 0;
			translate: 0 0.3em;
		}
	}

	@keyframes flank-in {
		from {
			opacity: 0;
			translate: var(--from) 0;
		}
	}

	.corner {
		position: absolute;
		bottom: calc(24px + var(--cookie-space, 0px));
	}

	.corner--bl {
		left: var(--gutter);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.corner--br {
		right: var(--gutter);
	}

	@media (prefers-reduced-motion: reduce) {
		.code,
		.flank {
			animation: none;
		}
	}
</style>
