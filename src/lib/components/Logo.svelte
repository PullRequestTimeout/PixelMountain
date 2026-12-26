<script lang="ts">
	interface Props {
		// Multiplies the whole logo; 1 is a 48px wordmark
		scale?: number;
		// Adds a class to each pixel so a parent can animate them one by one
		pixelClass?: string;
		// Hides "PixelMountain." to show just the mark
		wordmark?: boolean;
	}

	let { scale = 1, pixelClass = "", wordmark = true }: Props = $props();
</script>

<div class="logo" style:zoom={scale}>
	<div class="pixel-container">
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
		<div class="logo-pixel {pixelClass}"></div>
	</div>
	{#if wordmark}
		<!-- The space is for screen readers and voice control. It ends an inline block, so it takes up
		     no room -->
		<span class="wordmark"
			><span class="wordmark__first">{"Pixel "}</span>Mountain<span class="wordmark__dot">.</span
			></span
		>
	{/if}
</div>

<style>
	/* Geometry is in em of the wordmark size, measured from the master logo artwork:
	   pixels sit on a grid of columns (--col) and rows (--row) */
	.logo {
		--col: 0.1198em;
		--row: 0.1681em;
		--pixel: 0.1443em;
		position: relative;
		display: flex;
		align-items: flex-start;
		font-size: 48px;
		color: currentColor;
	}

	.pixel-container {
		position: relative;
		flex: none;
		width: calc(9 * var(--col) + var(--pixel));
		height: calc(5 * var(--row) + var(--pixel));
		/* Lines the mark's top up just above the wordmark's cap height */
		margin-top: 0.0369em;
	}

	.logo-pixel {
		position: absolute;
		left: calc(var(--c) * var(--col));
		top: calc(var(--r) * var(--row));
		width: var(--pixel);
		height: var(--pixel);
		border-radius: 0.02em;
		background-color: currentColor;
	}

	.logo-pixel:nth-child(1) {
		--c: 0;
		--r: 3;
	}

	.logo-pixel:nth-child(2) {
		--c: 1;
		--r: 2;
	}

	.logo-pixel:nth-child(3) {
		--c: 2;
		--r: 1;
	}

	.logo-pixel:nth-child(4) {
		--c: 3;
		--r: 0;
	}

	.logo-pixel:nth-child(5) {
		--c: 4;
		--r: 1;
	}

	.logo-pixel:nth-child(6) {
		--c: 5;
		--r: 2;
	}

	.logo-pixel:nth-child(7) {
		--c: 4;
		--r: 5;
	}

	.logo-pixel:nth-child(8) {
		--c: 5;
		--r: 4;
	}

	.logo-pixel:nth-child(9) {
		--c: 6;
		--r: 3;
	}

	.logo-pixel:nth-child(10) {
		--c: 7;
		--r: 2;
	}

	.logo-pixel:nth-child(11) {
		--c: 8;
		--r: 3;
	}

	.logo-pixel:nth-child(12) {
		--c: 9;
		--r: 4;
	}

	.wordmark {
		font-family: "Josefin Sans";
		font-weight: bold;
		letter-spacing: -0.0935em;
		font-size: 1em;
		line-height: 1.2;
		margin-left: -0.027em;
		white-space: nowrap;
	}

	.wordmark__first {
		display: inline-block;
	}

	.wordmark__dot {
		margin-left: 0.042em;
	}
</style>
