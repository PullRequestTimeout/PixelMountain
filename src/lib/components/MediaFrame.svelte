<script lang="ts">
	import { isVideo, type Media } from "$lib/content/types";
	import { reveal } from "$lib/actions/reveal";
	import { onMount } from "svelte";

	interface Props {
		media: Media;
		// CSS aspect ratio, e.g. "16 / 9"
		ratio?: string;
		sizes?: string;
		eager?: boolean;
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
		eager = false,
		animate = true,
		onopen,
		openLabel
	}: Props = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let controls = $state(false);

	// Muted autoplay only while the video is on screen, unless reduced motion is on
	onMount(() => {
		if (!videoEl || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const video = videoEl;
		const io = new IntersectionObserver(([entry]) => {
			if (controls) return;
			if (entry.isIntersecting) video.play().catch(() => {});
			else video.pause();
		});
		io.observe(video);
		return () => io.disconnect();
	});

	function playWithControls() {
		if (!videoEl) return;
		controls = true;
		videoEl.muted = false;
		videoEl.play().catch(() => {});
	}
</script>

{#snippet image()}
	{#if !isVideo(media)}
		<img
			class:par={animate}
			src={media.src}
			srcset={media.srcset}
			{sizes}
			alt={media.alt}
			width={media.width}
			height={media.height}
			loading={eager ? "eager" : "lazy"}
			decoding="async"
		/>
	{/if}
{/snippet}

<figure class="media">
	{#if isVideo(media)}
		<div class="media__frame" class:rv-img={animate} style:aspect-ratio={ratio} use:reveal>
			<!-- svelte-ignore a11y_media_has_caption -->
			<video
				bind:this={videoEl}
				src={media.video}
				poster={media.poster?.src}
				muted
				loop
				playsinline
				preload="none"
				{controls}
				aria-label={media.label}
			></video>
			{#if !controls}
				<button class="media__play" aria-label="Play video with sound" onclick={playWithControls}>
					<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
						<path d="M7 4l11 7-11 7z" fill="currentColor" />
					</svg>
				</button>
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
			{@render image()}
		</button>
	{:else}
		<div class="media__frame" class:rv-img={animate} style:aspect-ratio={ratio} use:reveal>
			{@render image()}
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
		.media__frame:hover img {
			scale: 1.04;
		}

		.media__play:hover {
			background: var(--accent-deep);
		}
	}

	.media__play {
		position: absolute;
		top: 50%;
		left: 50%;
		display: grid;
		place-items: center;
		width: 76px;
		height: 76px;
		border-radius: 50%;
		background: var(--accent);
		color: #fff;
		translate: -50% -50%;
		transition: background-color 0.3s;
	}
</style>
