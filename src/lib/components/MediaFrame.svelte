<script lang="ts">
	import { isVideo, type Img, type Media } from "$lib/content/types";
	import { reveal } from "$lib/actions/reveal";
	import { onMount } from "svelte";

	interface Props {
		media: Media;
		// CSS aspect ratio, e.g. "16 / 9"
		ratio?: string;
		sizes?: string;
		// For the first image on screen: loads it straight away, ahead of the others
		priority?: boolean;
		// Clip-open reveal and scroll parallax on the image
		animate?: boolean;
		// Makes the frame a button, e.g. to open a lightbox
		onopen?: () => void;
		openLabel?: string;
	}

	let {
		media,
		ratio = "4 / 3",
		sizes = "(max-width: 860px) 100vw, 60vw",
		priority = false,
		animate = true,
		onopen,
		openLabel
	}: Props = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let controls = $state(false);
	let playing = $state(false);
	// Once someone pauses, scrolling back into view doesn't restart it
	let userPaused = false;

	// Muted autoplay only while the video is on screen, unless reduced motion is on
	onMount(() => {
		if (!videoEl || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const video = videoEl;
		const io = new IntersectionObserver(([entry]) => {
			if (controls || userPaused) return;
			if (entry.isIntersecting) video.play().catch(() => {});
			else video.pause();
		});
		io.observe(video);
		return () => io.disconnect();
	});

	function togglePlay() {
		if (!videoEl) return;
		userPaused = !videoEl.paused;
		if (videoEl.paused) videoEl.play().catch(() => {});
		else videoEl.pause();
	}

	function playWithControls() {
		if (!videoEl) return;
		controls = true;
		videoEl.muted = false;
		videoEl.play().catch(() => {});
	}
</script>

{#snippet image(img: Img, isPoster = false)}
	<img
		class:par={animate && !isPoster}
		class:media__poster={isPoster}
		src={img.src}
		srcset={img.srcset}
		{sizes}
		alt={isPoster ? "" : img.alt}
		width={img.width}
		height={img.height}
		loading={priority ? "eager" : "lazy"}
		fetchpriority={priority ? "high" : undefined}
		decoding="async"
	/>
{/snippet}

<figure class="media">
	{#if isVideo(media)}
		<div class="media__frame" class:rv-img={animate} style:aspect-ratio={ratio} use:reveal>
			<!-- An image under the video rather than its poster attribute, so it can be responsive and lazy.
			     The video covers it once it plays -->
			{#if media.poster}{@render image(media.poster, true)}{/if}
			<!-- svelte-ignore a11y_media_has_caption -->
			<video
				bind:this={videoEl}
				src={media.video}
				muted
				loop
				playsinline
				preload="none"
				{controls}
				aria-label={media.label}
				onplay={() => (playing = true)}
				onpause={() => (playing = false)}
			></video>
			<!-- The muted loop can be paused; "Play with sound" (only for videos that have any) hands over
			     to the native controls -->
			{#if !controls}
				<div class="media__controls">
					<button
						class="media__btn"
						aria-label={playing ? "Pause video" : "Play video"}
						onclick={togglePlay}
					>
						<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
							{#if playing}
								<path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor" />
							{:else}
								<path d="M3 1.5l9 5.5-9 5.5z" fill="currentColor" />
							{/if}
						</svg>
					</button>
					{#if media.sound}
						<button class="media__btn media__sound" onclick={playWithControls}>
							<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
								<path d="M1.5 5h2.5l3.5-3v10L4 9H1.5z" fill="currentColor" />
								<path
									d="M10 4.5a3.5 3.5 0 0 1 0 5M11.8 2.7a6 6 0 0 1 0 8.6"
									stroke="currentColor"
									stroke-width="1.3"
								/>
							</svg>
							Play with sound
						</button>
					{/if}
				</div>
			{/if}
		</div>
	{:else if onopen}
		<button
			class="media__frame media__open"
			class:rv-img={animate}
			style:aspect-ratio={ratio}
			aria-label={openLabel ?? `Open ${media.alt}`}
			onclick={onopen}
			use:reveal
		>
			{@render image(media)}
		</button>
	{:else}
		<div class="media__frame" class:rv-img={animate} style:aspect-ratio={ratio} use:reveal>
			{@render image(media)}
		</div>
	{/if}
	{#if media.caption}
		<figcaption class="label mute">{media.caption}</figcaption>
	{/if}
</figure>

<style>
	.media {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.media__frame {
		position: relative;
		display: block;
		width: 100%;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
	}

	.media__frame img,
	.media__frame video {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: scale 1.2s var(--ease-out);
	}

	.media__open {
		cursor: zoom-in;
	}

	@media (hover: hover) {
		.media__frame:hover img:not(.media__poster) {
			scale: 1.04;
		}

		.media__btn:hover {
			background: rgba(0, 0, 0, 0.75);
		}

		.media__sound:hover {
			background: var(--accent-deep);
		}
	}

	.media__controls {
		position: absolute;
		right: 12px;
		bottom: 12px;
		left: 12px;
		display: flex;
		justify-content: space-between;
		gap: 8px;
		pointer-events: none;
	}

	.media__btn {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 8px;
		min-width: 44px;
		height: 44px;
		padding: 0 14px;
		font-size: 14px;
		font-weight: 500;
		color: #fff;
		background: rgba(0, 0, 0, 0.55);
		backdrop-filter: blur(6px);
		border-radius: 22px;
		pointer-events: auto;
		transition: background-color 0.3s;
	}

	.media__sound {
		background: var(--accent);
	}
</style>
