<script lang="ts">
	import MediaBlocks from "$lib/components/MediaBlocks.svelte";
	import { reveal } from "$lib/actions/reveal";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	let project = $derived(data.project);

	const pad = (n: number) => String(n).padStart(2, "0");
	const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

	let marqueePaused = $state(false);
</script>

<svelte:head>
	<title>{project.title} | Pixel Mountain Creative</title>
	<meta name="description" content={project.summary} />
</svelte:head>

<main>
	<div class="wrap narrow">
		<nav class="bar label" aria-label="Case study" data-rise style="--i: 0">
			<a href="/websites">← All websites</a>
			<span class="mute">Case study {pad(data.index + 1)} / {pad(data.total)}</span>
			{#if project.liveUrl}
				<a href={project.liveUrl} target="_blank" rel="noopener"
					>Visit site ↗<span class="visually-hidden"> (opens in a new tab)</span></a
				>
			{/if}
		</nav>
	</div>

	<h1 class="visually-hidden">{project.title}</h1>
	<div data-rise style="--i: 1">
		<div class="marquee" aria-hidden="true">
			<div class="marquee__track" class:paused={marqueePaused}>
				{#each Array(4) as _}
					<span class="marquee__title">{project.title}</span>
					<i></i>
				{/each}
			</div>
		</div>
		<div class="wrap narrow marquee__controls">
			<button class="label mute marquee__toggle" onclick={() => (marqueePaused = !marqueePaused)}>
				{marqueePaused ? "Play" : "Pause"} title
			</button>
		</div>
	</div>

	<div class="wrap narrow">
		<section class="intro" data-rise style="--i: 2">
			<dl>
				<dt class="label mute">Year</dt>
				<dd>{project.year}</dd>
				<dt class="label mute">Client</dt>
				<dd>{project.client}</dd>
				<dt class="label mute">Type</dt>
				<dd>{project.type}</dd>
				<dt class="label mute">Location</dt>
				<dd>{project.location}</dd>
				<dt class="label mute">Services</dt>
				<dd>{project.services.join(", ")}</dd>
				{#if project.liveUrl}
					<dt class="label mute">Live</dt>
					<dd>
						<a class="intro__live" href={project.liveUrl} target="_blank" rel="noopener"
							>{host(project.liveUrl)}<span class="visually-hidden"> (opens in a new tab)</span></a
						>
					</dd>
				{/if}
			</dl>
			<p class="lede">{project.intro}</p>
		</section>

		{#key project.slug}
			<MediaBlocks blocks={project.blocks} />
		{/key}

		{#if project.testimonial}
			<figure class="quote rv" use:reveal>
				<blockquote>“{project.testimonial.quote}”</blockquote>
				<figcaption class="label mute">
					{project.testimonial.name}{project.testimonial.org ? ` — ${project.testimonial.org}` : ""}
				</figcaption>
			</figure>
		{/if}

		<a class="next" href="/websites/{data.next.slug}">
			<span class="next__text">
				<span class="label mute">Next project — {pad(((data.index + 1) % data.total) + 1)}</span>
				<span class="next__title">{data.next.title}</span>
			</span>
			<span class="next__media">
				<img
					src={data.next.cover.src}
					alt=""
					width={data.next.cover.width}
					height={data.next.cover.height}
					loading="lazy"
				/>
			</span>
		</a>
	</div>
</main>

<style>
	main {
		padding-top: 96px;
	}

	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px 24px;
	}

	.bar a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		transition: color 0.3s;
	}

	/* Title marquee ---------------------------------------------------------- */

	.marquee {
		overflow: hidden;
		padding: 24px 0 0;
	}

	.marquee__track.paused {
		animation-play-state: paused;
	}

	.marquee__controls {
		display: flex;
		justify-content: flex-end;
		margin-bottom: 24px;
	}

	.marquee__toggle {
		min-height: 44px;
		transition: color 0.3s;
	}

	.marquee__track {
		display: flex;
		align-items: center;
		gap: 0.25em;
		width: max-content;
		font-size: clamp(88px, 13vw, 210px);
		animation: marquee 34s linear infinite;
	}

	.marquee__title {
		font-family: var(--display-font);
		font-weight: 700;
		letter-spacing: -0.07em;
		line-height: 0.95;
		white-space: nowrap;
		padding-top: 0.12em;
	}

	/* A single pixel separates the titles, in the text colour */
	.marquee i {
		flex: none;
		width: max(16px, 0.12em);
		height: max(16px, 0.12em);
		margin: 0 0.15em;
		border-radius: 3px;
		background: var(--ink);
	}

	@keyframes marquee {
		to {
			transform: translateX(-50%);
		}
	}

	/* Drift and fade the marquee as the page scrolls */
	@supports (animation-timeline: scroll()) {
		.marquee {
			animation: marquee-out linear both;
			animation-timeline: scroll(root);
			animation-range: 0 900px;
		}

		@keyframes marquee-out {
			to {
				transform: translateX(-12%);
				opacity: 0.25;
			}
		}
	}

	/* Intro -------------------------------------------------------------------- */

	.intro {
		display: grid;
		grid-template-columns: 300px 1fr;
		gap: 32px;
		padding-bottom: clamp(64px, 9vw, 128px);
	}

	.intro dl {
		display: grid;
		grid-template-columns: 90px 1fr;
		gap: 8px 16px;
		align-content: start;
	}

	.intro dt {
		padding-top: 3px;
	}

	.intro__live {
		text-decoration: underline;
		text-underline-offset: 3px;
		transition: color 0.3s;
	}

	/* Quote and next project ------------------------------------------------------ */

	.quote {
		padding: clamp(80px, 10vw, 160px) 0 0;
		text-align: center;
	}

	.quote blockquote {
		max-width: 28ch;
		margin: 0 auto 28px;
		font-size: clamp(26px, 3vw, 42px);
		font-weight: 500;
		letter-spacing: -0.03em;
		line-height: 1.15;
	}

	.next {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 32px;
		margin: clamp(80px, 10vw, 160px) 0 clamp(64px, 8vw, 120px);
		padding-top: 32px;
		border-top: 1px solid var(--line);
	}

	.next__text {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.next__title {
		font-size: clamp(40px, 6vw, 92px);
		font-weight: 500;
		letter-spacing: -0.045em;
		line-height: 1;
		transition: translate 0.8s var(--ease-out);
	}

	.next__media {
		flex: none;
		width: 340px;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
		clip-path: inset(12%);
		transition: clip-path 1s var(--ease-out);
	}

	.next__media img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	@media (hover: hover) {
		.bar a:hover {
			color: var(--link);
		}

		.marquee__toggle:hover,
		.intro__live:hover {
			color: var(--link);
		}

		.next:hover .next__media {
			clip-path: inset(0);
		}

		.next:hover .next__title {
			translate: 14px 0;
		}
	}

	@media (max-width: 860px) {
		.intro {
			grid-template-columns: 1fr;
		}

		.next {
			flex-direction: column;
			align-items: flex-start;
		}

		.next__media {
			width: 100%;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.marquee,
		.marquee__track {
			animation: none;
		}

		.marquee__controls {
			visibility: hidden;
		}
	}
</style>
