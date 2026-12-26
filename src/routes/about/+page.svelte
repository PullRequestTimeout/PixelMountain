<script lang="ts">
	import MediaFrame from "$lib/components/MediaFrame.svelte";
	import { services, testimonials, values } from "$lib/content/about";
	import { localImg } from "$lib/content/media";
	import { photos } from "$lib/content/photos";
	import { reveal } from "$lib/actions/reveal";

	// Photo strip: catalogue images at varying heights
	const strip = photos
		.filter((p) => p.aboutStrip)
		.sort((a, b) => a.aboutStrip! - b.aboutStrip!)
		.map((p, i) => ({ ...p, h: [300, 340, 280, 320][i % 4] }));
	const stripSizes = ({ width, height, h }: (typeof strip)[number]) =>
		`(max-width: 860px) ${Math.round((220 * width) / height)}px, ${Math.round((h * width) / height)}px`;
	let stripPaused = $state(false);

	let current = $state(0);
	let direction = $state(1);
	const go = (step: number) => {
		direction = step;
		current = (current + step + testimonials.length) % testimonials.length;
	};
	let testimonial = $derived(testimonials[current]);
</script>

<svelte:head>
	<title>About | Pixel Mountain Creative</title>
	<meta
		name="description"
		content="Pixel Mountain Creative is a small creative agency in Rossland, British Columbia, making websites and photography for small businesses."
	/>
</svelte:head>

<main>
	<div class="wrap">
		<section class="hero">
			<h1 class="hero__title">
				<span class="hero__line"><span style="--i: 0">Explorers,</span></span>
				<span class="hero__line hero__line--2"><span style="--i: 1">Creators,</span></span>
				<span class="hero__line hero__line--3"><span style="--i: 2">Innovators<b>.</b></span></span>
			</h1>
			<p class="hero__intro" data-rise style="--i: 3">
				Pixel Mountain Creative is a small creative agency in Rossland, British Columbia. We come
				from a background of small business, and we make websites and photography for others like
				us.
			</p>
		</section>
	</div>

	<section class="strip" aria-label="Recent photography">
		<div class="strip__track" class:paused={stripPaused}>
			<!-- Four copies, looping by two, so the strip is always wider than the screen -->
			{#each [0, 1, 2, 3] as copy}
				{#each strip as photo, i}
					<figure
						class="strip__frame"
						style:height="{photo.h}px"
						aria-hidden={copy > 0 || undefined}
					>
						<img
							src={photo.src}
							srcset={photo.srcset}
							sizes={stripSizes(photo)}
							alt={copy > 0 ? "" : photo.alt}
							width={photo.width}
							height={photo.height}
							loading={copy === 0 && i < 5 ? "eager" : "lazy"}
							fetchpriority={copy === 0 && i < 2 ? "high" : undefined}
						/>
					</figure>
				{/each}
			{/each}
		</div>
		<div class="wrap strip__controls">
			<button class="label mute strip__toggle" onclick={() => (stripPaused = !stripPaused)}>
				{stripPaused ? "Play" : "Pause"} photo strip
			</button>
		</div>
	</section>

	<div class="wrap">
		<section class="who" aria-labelledby="who-title">
			<h2 id="who-title" class="h2 rv" use:reveal>Who we are</h2>
			<div class="who__text rv" use:reveal>
				<p class="who__statement">
					We design, build and photograph in-house, then look after your site once it’s live.
				</p>
				<p>
					Pixel Mountain Creative was founded by a programmer, photographer and designer, so
					businesses could get all three from one place.
				</p>
				<p>
					We can almost always take a project from concept to completion ourselves. If something
					falls outside our skills, we bring in someone from our large network of local creative
					professionals.
				</p>
			</div>
			<div class="who__portrait">
				<MediaFrame
					media={{
						...localImg("images/DSC09910", "Jacob Druery snowboarding", 1290, 1720),
						caption: "Jacob Druery"
					}}
					ratio="3 / 4"
					sizes="(max-width: 860px) 100vw, 23vw"
				/>
			</div>
		</section>

		<section class="services" id="services" aria-labelledby="services-title">
			<h2 id="services-title" class="h2 rv" use:reveal>What we do</h2>
			<ul class="services__list">
				{#each services as service}
					<li class="service rv" use:reveal>
						<span class="service__thumb">
							<img
								src={service.image.src}
								srcset={service.image.srcset}
								sizes="(max-width: 480px) 140px, 280px"
								alt=""
								width="280"
								height="210"
								loading="lazy"
							/>
						</span>
						<div class="service__text">
							<h3>{service.title}</h3>
							<p>{service.body}</p>
						</div>
					</li>
				{/each}
			</ul>
		</section>

		<section class="values" aria-labelledby="values-title">
			<h2 id="values-title" class="h2 rv" use:reveal>Why us</h2>
			<ul class="values__list">
				{#each values as value}
					<li class="value rv" use:reveal>
						<h3>{value.title}.</h3>
						<p>{value.body}</p>
					</li>
				{/each}
			</ul>
		</section>

		<section
			class="testimonials"
			aria-labelledby="testimonials-title"
			aria-roledescription="carousel"
		>
			<h2 id="testimonials-title" class="h2">What clients say</h2>
			<div class="testimonials__media">
				{#key current}
					<img
						class:from-left={direction < 0}
						src={testimonial.image.src}
						srcset={testimonial.image.srcset}
						sizes="(max-width: 860px) 100vw, 40vw"
						alt=""
						width={testimonial.image.width}
						height={testimonial.image.height}
						loading="lazy"
					/>
				{/key}
			</div>
			<div class="testimonials__body">
				<div aria-live="polite">
					{#key current}
						<figure class="testimonials__quote">
							<blockquote>“{testimonial.quote}”</blockquote>
							<figcaption class="mute">{testimonial.name}, {testimonial.org}</figcaption>
						</figure>
					{/key}
				</div>
				<div class="testimonials__controls">
					<button
						class="testimonials__btn"
						aria-label="Previous testimonial"
						onclick={() => go(-1)}
					>
						<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
							<path d="M13 7H1M6 2L1 7l5 5" stroke="currentColor" stroke-width="1.5" />
						</svg>
					</button>
					<button class="testimonials__btn" aria-label="Next testimonial" onclick={() => go(1)}>
						<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
							<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
						</svg>
					</button>
					<div class="testimonials__dots">
						{#each testimonials as t, i}
							<button
								class="testimonials__dot"
								class:active={i === current}
								aria-label="Show testimonial from {t.name}"
								aria-current={i === current || undefined}
								onclick={() => {
									direction = i > current ? 1 : -1;
									current = i;
								}}><i></i></button
							>
						{/each}
					</div>
				</div>
			</div>
		</section>
	</div>
</main>

<style>
	main {
		padding-top: 120px;
	}

	/* Hero ------------------------------------------------------------------- */

	.hero {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 24px 28px;
		align-items: end;
		padding-bottom: clamp(64px, 8vw, 120px);
	}

	.hero__title {
		grid-column: 1 / 10;
		display: flex;
		flex-direction: column;
		font-family: var(--display-font);
		font-size: clamp(60px, 9vw, 148px);
		font-weight: 700;
		letter-spacing: -0.07em;
		line-height: 0.92;
	}

	.hero__line {
		display: block;
		overflow: hidden;
		padding-top: 0.1em;
	}

	.hero__line > span {
		display: block;
		animation: line-up 1.3s var(--ease-out) both;
		animation-delay: calc(200ms + var(--i) * 120ms);
	}

	.hero__line--2 {
		padding-left: 0.9em;
	}

	.hero__line--3 {
		padding-left: 0.35em;
	}

	.hero__title b {
		color: var(--accent);
	}

	@keyframes line-up {
		from {
			transform: translateY(105%);
		}
	}

	.hero__intro {
		grid-column: 10 / 13;
		color: var(--ink-2);
	}

	/* Photo strip ---------------------------------------------------------------- */

	.strip {
		overflow: hidden;
		padding-bottom: clamp(64px, 8vw, 120px);
	}

	.strip__track {
		display: flex;
		align-items: flex-end;
		gap: 16px;
		width: max-content;
		animation: strip 165s linear infinite;
	}

	.strip__track:hover,
	.strip__track.paused {
		animation-play-state: paused;
	}

	@keyframes strip {
		to {
			transform: translateX(calc(-50% - 8px));
		}
	}

	.strip__frame {
		flex: none;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
		transition: translate 0.6s var(--ease-out);
	}

	.strip__frame img {
		width: auto;
		height: 100%;
		max-width: none;
	}

	.strip__controls {
		display: flex;
		justify-content: flex-end;
		margin-top: 8px;
	}

	.strip__toggle {
		min-height: 44px;
		transition: color 0.3s;
	}

	/* Who we are -------------------------------------------------------------------- */

	.who,
	.services,
	.values {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 32px 28px;
		padding: clamp(64px, 9vw, 140px) 0;
	}

	.who h2,
	.services h2,
	.values h2 {
		grid-column: 1 / 4;
	}

	.who__text {
		grid-column: 4 / 9;
		display: flex;
		flex-direction: column;
		gap: 18px;
		color: var(--ink-2);
	}

	.who__statement {
		font-size: clamp(26px, 2.6vw, 38px);
		font-weight: 500;
		letter-spacing: -0.03em;
		line-height: 1.15;
		color: var(--ink);
	}

	.who__portrait {
		grid-column: 10 / 13;
	}

	/* What we do --------------------------------------------------------------------- */

	.services {
		padding-block: clamp(24px, 3vw, 48px);
	}

	.services__list {
		grid-column: 4 / 13;
		display: flex;
		flex-direction: column;
		gap: clamp(24px, 3vw, 40px);
		list-style: none;
	}

	.service {
		display: grid;
		grid-template-columns: minmax(0, 280px) minmax(0, 1fr);
		gap: clamp(20px, 3vw, 48px);
		align-items: center;
	}

	.service__text {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-width: 52ch;
	}

	.service h3 {
		font-size: clamp(22px, 2vw, 28px);
		letter-spacing: -0.02em;
	}

	.service p {
		color: var(--ink-2);
	}

	.service__thumb {
		display: block;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
	}

	.service__thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* Why us ---------------------------------------------------------------------------- */

	.values__list {
		grid-column: 4 / 11;
		display: flex;
		flex-direction: column;
		gap: 24px;
		list-style: none;
	}

	/* The heading runs into its sentence, so each reads as one statement */
	.value {
		font-size: clamp(20px, 1.9vw, 28px);
		letter-spacing: -0.02em;
		line-height: 1.35;
		text-wrap: pretty;
	}

	.value h3,
	.value p {
		display: inline;
		font-size: inherit;
		letter-spacing: inherit;
		line-height: inherit;
	}

	.value p {
		color: var(--mute);
	}

	/* Testimonials ------------------------------------------------------------------------ */

	.testimonials {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 32px 28px;
		align-items: center;
		padding: clamp(64px, 9vw, 140px) 0;
		border-top: 1px solid var(--line);
	}

	.testimonials h2 {
		grid-column: 1 / -1;
	}

	.testimonials__media {
		grid-column: 1 / 6;
		position: relative;
		aspect-ratio: 4 / 5;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
	}

	.testimonials__media img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		animation: wipe-left 1s var(--ease-out) both;
	}

	.testimonials__media img.from-left {
		animation-name: wipe-right;
	}

	@keyframes wipe-left {
		from {
			clip-path: inset(0 0 0 100%);
		}
	}

	@keyframes wipe-right {
		from {
			clip-path: inset(0 100% 0 0);
		}
	}

	.testimonials__body {
		grid-column: 7 / 13;
		display: flex;
		flex-direction: column;
		gap: 28px;
	}

	.testimonials__quote {
		animation: rise 0.9s var(--ease-out) both;
	}

	.testimonials__quote blockquote {
		margin-bottom: 20px;
		font-size: clamp(22px, 2.2vw, 32px);
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.25;
	}

	.testimonials__controls {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.testimonials__btn {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid var(--line-strong);
		border-radius: 50%;
		transition: border-color 0.3s;
	}

	.testimonials__dots {
		display: flex;
		margin-left: 12px;
	}

	.testimonials__dot {
		display: grid;
		place-items: center;
		width: 28px;
		height: 44px;
	}

	.testimonials__dot i {
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: var(--line-strong);
		transition: background-color 0.3s;
	}

	.testimonials__dot.active i {
		background: var(--accent);
	}

	@media (hover: hover) {
		.strip__frame:hover {
			translate: 0 -10px;
		}

		.strip__toggle:hover {
			color: var(--ink);
		}

		.testimonials__btn:hover {
			border-color: var(--ink);
		}
	}

	@media (max-width: 860px) {
		.hero,
		.who,
		.services,
		.values,
		.testimonials {
			grid-template-columns: 1fr;
		}

		.hero > *,
		.who > *,
		.services > *,
		.values > *,
		.testimonials > *,
		.services__list,
		.values__list {
			grid-column: 1 !important;
		}

		.strip__frame {
			height: 220px !important;
		}
	}

	@media (max-width: 480px) {
		.service {
			grid-template-columns: 104px 1fr;
			align-items: start;
		}

		.service__thumb {
			aspect-ratio: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hero__line > span,
		.strip__track,
		.testimonials__media img,
		.testimonials__quote {
			animation: none;
		}

		.strip {
			overflow-x: auto;
		}
	}
</style>
