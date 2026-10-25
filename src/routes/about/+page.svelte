<script lang="ts">
	import MediaFrame from "$lib/components/MediaFrame.svelte";
	import { services, testimonials, values } from "$lib/content/about";
	import { photos } from "$lib/content/photos";
	import { reveal } from "$lib/actions/reveal";

	const pad = (n: number) => String(n).padStart(2, "0");

	// Photo strip: catalogue images at varying heights
	const strip = photos.slice(0, 12).map((p, i) => ({ ...p, h: [300, 340, 280, 320][i % 4] }));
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
		content="Pixel Mountain Creative is a boutique creative agency nestled in the mountains of British Columbia, making websites and photography for small businesses."
	/>
</svelte:head>

<main>
	<div class="wrap">
		<section class="hero">
			<p class="label mute hero__label" data-rise style="--i: 0">About — Pixel Mountain Creative</p>
			<h1 class="hero__title">
				<span class="hero__line"><span style="--i: 0">Explorers,</span></span>
				<span class="hero__line hero__line--2"><span style="--i: 1">Creators,</span></span>
				<span class="hero__line hero__line--3"><span style="--i: 2">Innovators<b>.</b></span></span>
			</h1>
			<p class="hero__intro" data-rise style="--i: 3">
				Pixel Mountain are a boutique creative agency nestled in the mountains of British Columbia.
				We come from a background of small business and love helping the local community achieve
				their digital dreams.
			</p>
		</section>
	</div>

	<section class="strip" aria-label="Recent photography">
		<div class="strip__track" class:paused={stripPaused}>
			{#each [0, 1] as copy}
				{#each strip as photo}
					<figure
						class="strip__frame"
						style:height="{photo.h}px"
						aria-hidden={copy === 1 || undefined}
					>
						<img
							src={photo.src}
							srcset={photo.srcset}
							sizes="400px"
							alt={copy === 1 ? "" : photo.alt}
							width={photo.width}
							height={photo.height}
							loading="lazy"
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
			<h2 id="who-title" class="label mute rv" use:reveal>Who we are</h2>
			<div class="who__text rv" use:reveal>
				<p class="who__statement">
					We are a creative collective with a passion for crafting engaging digital experiences.
				</p>
				<p>
					Pixel Mountain Creative was founded by a passionate programmer, photographer, and designer
					aiming to create a one-stop shop for businesses looking to elevate their digital presence.
				</p>
				<p>
					We are a small boutique agency that can almost always see a digital project through from
					concept to completion in-house, but if anything is a little outside our wheelhouse we have
					a large network of local creative professionals at our disposal to make sure our creation
					is everything you need.
				</p>
			</div>
			<div class="who__portrait">
				<MediaFrame
					media={{
						src: "/assets/images/DSC09910.jpg",
						alt: "Jacob Druery snowboarding",
						width: 1290,
						height: 1720,
						caption: "Jacob Druery"
					}}
					ratio="3 / 4"
					sizes="(max-width: 860px) 100vw, 30vw"
				/>
			</div>
		</section>

		<section class="services" id="services" aria-labelledby="services-title">
			<h2 id="services-title" class="label mute rv" use:reveal>What we do</h2>
			<ol class="services__list">
				{#each services as service, i}
					<li class="service rv" use:reveal>
						<span class="label service__num">{pad(i + 1)}</span>
						<h3>{service.title}</h3>
						<p>{service.body}</p>
						<span class="service__thumb">
							<img src={service.image} alt="" width="140" height="105" loading="lazy" />
						</span>
					</li>
				{/each}
			</ol>
		</section>

		<section class="values" aria-labelledby="values-title">
			<h2 id="values-title" class="label mute rv" use:reveal>Why us</h2>
			<ul class="values__grid">
				{#each values as value, i}
					<li class="value rv" use:reveal>
						<span class="label">{pad(i + 1)}</span>
						<h3>{value.title}</h3>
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
			<h2 id="testimonials-title" class="visually-hidden">What clients say</h2>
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
				<p class="label mute">Client words — {pad(current + 1)} / {pad(testimonials.length)}</p>
				<div aria-live="polite">
					{#key current}
						<figure class="testimonials__quote">
							<blockquote>“{testimonial.quote}”</blockquote>
							<figcaption class="label mute">{testimonial.name} — {testimonial.org}</figcaption>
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

	.hero__label {
		grid-column: 1 / -1;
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
		animation: strip 70s linear infinite;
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
		letter-spacing: 0.06em;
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
		list-style: none;
		border-top: 1px solid var(--line);
	}

	.service {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) minmax(0, 1.4fr) 140px;
		gap: 24px;
		align-items: start;
		padding: 28px 0;
		border-bottom: 1px solid var(--line);
		transition: padding-left 0.6s var(--ease-out);
	}

	.service h3 {
		font-size: clamp(22px, 2vw, 28px);
		letter-spacing: -0.02em;
	}

	.service p {
		color: var(--ink-2);
	}

	.service__num {
		padding-top: 6px;
		transition: color 0.3s;
	}

	.service__thumb {
		display: block;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
		clip-path: inset(0 0 100% 0);
		transition: clip-path 0.8s var(--ease-out);
	}

	.service__thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* Why us ---------------------------------------------------------------------------- */

	.values__grid {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 28px;
		list-style: none;
	}

	.value {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.value .label {
		color: var(--link);
	}

	/* Same scale as the "What we do" headings above */
	.value h3 {
		font-size: clamp(22px, 2vw, 28px);
		letter-spacing: -0.02em;
	}

	.value p {
		color: var(--ink-2);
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

		.service:hover {
			padding-left: 12px;
		}

		.service:hover .service__num {
			color: var(--link);
		}

		.service:hover .service__thumb {
			clip-path: inset(0);
		}

		.testimonials__btn:hover {
			border-color: var(--ink);
		}
	}

	@media (max-width: 1024px) {
		.service {
			grid-template-columns: 48px 1fr;
		}

		.service p {
			grid-column: 2;
		}

		.service__thumb {
			display: none;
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
		.values__grid {
			grid-column: 1 !important;
		}

		.values__grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.strip__frame {
			height: 220px !important;
		}
	}

	@media (max-width: 480px) {
		.values__grid {
			grid-template-columns: 1fr;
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
