<script lang="ts">
	import MediaFrame from "$lib/components/MediaFrame.svelte";
	import { websites } from "$lib/content/websites";
	import { services, testimonials } from "$lib/content/about";
	import { websitePackages } from "$lib/content/packages";
	import { openContact } from "$lib/stores/contact";
	import { reveal } from "$lib/actions/reveal";

	const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

	let active = $state(0);
	// A tap on a row only swaps the preview; touch users reach the case study from the spreads
	let pointerType = "";
	const tapRow = (e: MouseEvent, i: number) => {
		if (pointerType === "touch") {
			e.preventDefault();
			active = i;
		}
		pointerType = "";
	};

	// Standard and large spreads alternate sides; wide ones fill the row, so they don't count
	const spreads = websites.map((site, i) => ({
		site,
		flip: websites.slice(0, i).filter((w) => w.spread !== "wide").length % 2 === 1,
		quote: testimonials.find((t) => t.project === site.slug)
	}));
</script>

<svelte:head>
	<title>Websites | Pixel Mountain Creative</title>
	<meta
		name="description"
		content="Custom websites and eCommerce for businesses in the West Kootenays, designed, built and looked after by Pixel Mountain Creative in Rossland, BC."
	/>
</svelte:head>

<main>
	<section class="index" aria-labelledby="index-title">
		<div class="index__cluster">
			<div data-rise style="--i: 0">
				<div class="index__preview">
					<!-- Hidden on phones, where 1px picks the smallest file -->
					{#each websites as site, i}
						{@const preview = site.preview ?? site.cover}
						<img
							class:active={i === active}
							src={preview.src}
							srcset={preview.srcset}
							sizes="(max-width: 860px) 1px, 380px"
							alt=""
							width={preview.width}
							height={preview.height}
							loading={i === 0 ? "eager" : "lazy"}
						/>
					{/each}
				</div>
				<p class="index__preview-meta mute">{websites[active].type}</p>
			</div>
			<div>
				<div class="index__head" data-rise style="--i: 1">
					<h1 id="index-title" class="page-title">Websites</h1>
					<p class="index__intro">
						Custom websites and eCommerce for businesses in the West Kootenays. We design them,
						build them and look after them once they're live.
					</p>
				</div>
				<ul class="index__rows" data-rise style="--i: 2">
					{#each websites as site, i}
						<li>
							<a
								class="index__row"
								class:active={i === active}
								href="/websites/{site.slug}"
								onmouseenter={() => (active = i)}
								onfocus={() => (active = i)}
								onpointerdown={(e) => (pointerType = e.pointerType)}
								onclick={(e) => tapRow(e, i)}
							>
								<span class="index__title">{site.title}</span>
								<span class="mute index__tags">{site.sector} · {site.year}</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</div>
		<a class="index__down label mute" href="#work">
			Scroll for the work
			<svg width="10" height="12" viewBox="0 0 10 12" fill="none" aria-hidden="true">
				<path d="M5 1v10M1 7l4 4 4-4" stroke="currentColor" stroke-width="1.4" />
			</svg>
		</a>
	</section>

	<div class="wrap" id="work">
		{#each spreads as { site, flip, quote }, i}
			{@const wide = site.spread === "wide"}
			<article
				class="spread"
				class:spread--flip={flip && !wide}
				class:spread--large={site.spread === "large"}
				class:spread--wide={wide}
			>
				<a class="spread__media" href="/websites/{site.slug}" tabindex="-1" aria-hidden="true">
					<MediaFrame
						media={{ ...((wide && site.wideCover) || site.cover), alt: "" }}
						ratio={wide ? "2 / 1" : "4 / 3"}
						sizes={wide
							? "(max-width: 1023px) 100vw, calc(100vw - 112px)"
							: `(max-width: 860px) 100vw, ${site.spread === "large" ? 70 : 55}vw`}
						priority={i === 0}
					/>
				</a>
				<div class="spread__text rv" use:reveal>
					<h2 class="h2">{site.title}</h2>
					<p class="spread__summary">{site.summary}</p>
					<dl>
						<dt class="mute">Sector</dt>
						<dd>{site.sector}</dd>
						<dt class="mute">Services</dt>
						<dd>{site.services.join(", ")}</dd>
						<dt class="mute">Year</dt>
						<dd>{site.year}</dd>
						{#if site.liveUrl}
							<dt class="mute">Live</dt>
							<dd>
								<a class="spread__live" href={site.liveUrl} target="_blank" rel="noopener"
									>{host(site.liveUrl)}<span class="visually-hidden"> (opens in a new tab)</span></a
								>
							</dd>
						{/if}
					</dl>
					<a class="lnk" href="/websites/{site.slug}">
						<span class="roll"><span data-t="Read the case study">Read the case study</span></span
						><span class="visually-hidden">: {site.title}</span>
						<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
							<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.4" />
						</svg>
					</a>
				</div>
				{#if wide && quote}
					<figure class="spread__quote rv" use:reveal>
						<blockquote>“{quote.quote}”</blockquote>
						<figcaption class="mute">{quote.name}, {quote.org}</figcaption>
					</figure>
				{/if}
			</article>
		{/each}

		<section class="how" aria-labelledby="how-title">
			<h2 id="how-title" class="h2 rv" use:reveal>How we work</h2>
			{#each services.slice(0, 2) as service}
				<div class="how__item rv" use:reveal>
					<h3>{service.title}</h3>
					<p>{service.body}</p>
				</div>
			{/each}
		</section>

		<section class="packages" id="packages" aria-labelledby="packages-title">
			<div class="packages__head rv" use:reveal>
				<h2 id="packages-title" class="section-display">Packages &amp; pricing</h2>
				<p class="packages__lede">
					Fully customized websites to suit your business needs: mobile-first, accessible and
					responsive, with all ongoing maintenance included.
				</p>
			</div>
			<ul class="packages__grid">
				{#each websitePackages as pkg, i}
					<li
						class="package rv"
						class:package--featured={pkg.featured}
						use:reveal
						style:transition-delay="{i * 80}ms"
					>
						{#if pkg.featured}<span class="label package__badge">Recommended</span>{/if}
						<h3>{pkg.name}</h3>
						<p class="package__price">
							{#if pkg.from}<span class="mute">From</span>{/if}
							<span class="package__amount">${Number(pkg.price).toLocaleString("en-CA")}</span>
							{#if pkg.unit}<span class="mute">{pkg.unit}</span>{/if}
						</p>
						<p class="package__desc">{pkg.description}</p>
						<ul class="package__features">
							{#each pkg.features as feature}
								<li>{feature}</li>
							{/each}
						</ul>
						<button
							class="btn package__cta"
							aria-haspopup="dialog"
							onclick={() => openContact("web", pkg.key)}
						>
							{pkg.cta}
							<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
								<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
							</svg>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</main>

<style>
	/* Index stage ---------------------------------------------------------- */

	.index {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 100svh;
		padding: 120px var(--gutter) 110px;
	}

	.index__cluster {
		display: grid;
		grid-template-columns: minmax(0, 380px) minmax(0, 640px);
		gap: 56px;
		align-items: center;
		width: 100%;
		max-width: 1076px;
	}

	.index__preview {
		position: relative;
		aspect-ratio: 3 / 4;
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
	}

	.index__preview img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		clip-path: inset(100% 0 0 0);
		scale: 1.12;
		transition:
			clip-path 1s var(--ease-out),
			scale 1s var(--ease-out);
	}

	.index__preview img.active {
		z-index: 1;
		clip-path: inset(0);
		scale: 1;
	}

	.index__preview-meta {
		margin-top: 12px;
	}

	.index__head {
		margin-bottom: 32px;
	}

	.index__rows {
		list-style: none;
		border-top: 1px solid var(--line);
	}

	.index__row {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		gap: 16px;
		padding: 15px 0;
		border-bottom: 1px solid var(--line);
	}

	/* Inactive titles are muted rather than faded, so they keep enough contrast */
	.index__title {
		display: inline-flex;
		align-items: center;
		font-size: clamp(24px, 2.6vw, 36px);
		font-weight: 500;
		letter-spacing: -0.03em;
		line-height: 1.1;
		color: var(--mute);
		transition: color 0.5s var(--ease-out);
	}

	.index__row.active .index__title {
		color: var(--ink);
	}

	.index__title::before {
		content: "";
		width: 0;
		height: 11px;
		margin-right: 0;
		border-radius: 2px;
		background: var(--accent);
		transition:
			width 0.5s var(--ease-out),
			margin-right 0.5s var(--ease-out);
	}

	.index__row.active .index__title::before {
		width: 11px;
		margin-right: 14px;
	}

	.index__intro {
		max-width: 50ch;
		margin-top: 20px;
		font-size: 18px;
		color: var(--ink-2);
	}

	.index__down {
		position: absolute;
		bottom: 26px;
		left: 50%;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		translate: -50% 0;
	}

	/* Spreads --------------------------------------------------------------- */

	.spread {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 0 28px;
		align-items: center;
		padding: clamp(64px, 9vw, 140px) 0;
	}

	.spread__media {
		grid-column: 1 / 8;
	}

	.spread__text {
		grid-column: 9 / 13;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 18px;
	}

	.spread--flip .spread__media {
		grid-column: 6 / 13;
		grid-row: 1;
	}

	.spread--flip .spread__text {
		grid-column: 1 / 5;
		grid-row: 1;
	}

	/* A bigger image, with the text at its foot */
	.spread--large {
		align-items: end;
	}

	.spread--large .spread__media {
		grid-column: 1 / 10;
	}

	.spread--large .spread__text {
		grid-column: 10 / 13;
	}

	.spread--large.spread--flip .spread__media {
		grid-column: 4 / 13;
	}

	.spread--large.spread--flip .spread__text {
		grid-column: 1 / 4;
	}

	/* The full width, with the client's own words beside the details */
	.spread--wide {
		row-gap: 48px;
		align-items: start;
	}

	.spread--wide .spread__media {
		grid-column: 1 / -1;
	}

	.spread--wide .spread__text {
		grid-column: 1 / 5;
	}

	.spread__quote {
		grid-column: 6 / 13;
	}

	.spread__quote blockquote {
		margin-bottom: 20px;
		font-size: clamp(21px, 2vw, 30px);
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.35;
	}

	.spread__summary {
		font-size: 18px;
		color: var(--ink-2);
	}

	.spread dl {
		display: grid;
		grid-template-columns: 90px 1fr;
		gap: 8px 16px;
		width: 100%;
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}

	.spread__live {
		text-decoration: underline;
		text-underline-offset: 3px;
		transition: color 0.3s;
	}

	/* How we work ------------------------------------------------------------ */

	.how {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 32px 28px;
		padding: clamp(64px, 9vw, 140px) 0;
		border-top: 1px solid var(--line);
	}

	.how h2 {
		grid-column: 1 / 5;
	}

	.how__item {
		grid-column: span 4;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.how__item h3 {
		font-size: clamp(22px, 2vw, 28px);
		letter-spacing: -0.02em;
	}

	.how__item p {
		color: var(--ink-2);
	}

	/* Packages ------------------------------------------------------------------ */

	.packages {
		padding: clamp(64px, 9vw, 140px) 0;
		border-top: 1px solid var(--line);
		scroll-margin-top: 40px;
	}

	.packages__head {
		display: flex;
		flex-direction: column;
		gap: 18px;
		max-width: 720px;
		margin-bottom: 56px;
	}

	.packages__lede {
		max-width: 52ch;
		color: var(--ink-2);
	}

	.packages__grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 16px;
		list-style: none;
	}

	.package {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 28px 24px 24px;
		border: 1px solid var(--line);
		border-radius: 4px;
		background: var(--bg-2);
	}

	.package--featured {
		position: relative;
		border-color: var(--accent);
	}

	.package__badge {
		position: absolute;
		top: 0;
		left: 24px;
		padding: 4px 10px;
		border-radius: 2px;
		background: var(--accent);
		color: #fff;
		translate: 0 -50%;
	}

	.package h3 {
		font-size: 24px;
		letter-spacing: -0.02em;
	}

	.package__price {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px;
	}

	.package__amount {
		font-size: clamp(40px, 3.6vw, 52px);
		font-weight: 500;
		letter-spacing: -0.04em;
		line-height: 1;
	}

	.package__desc {
		color: var(--ink-2);
	}

	.package__features {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-top: 18px;
		border-top: 1px solid var(--line);
		list-style: none;
		font-size: 15px;
	}

	.package__features li {
		display: flex;
		gap: 12px;
	}

	.package__features li::before {
		content: "";
		flex: none;
		width: 7px;
		height: 7px;
		margin-top: 8px;
		border-radius: 2px;
		background: var(--accent);
	}

	.package__cta {
		justify-content: space-between;
		margin-top: auto;
	}

	@media (hover: hover) {
		.spread__live:hover {
			color: var(--link);
		}
	}

	/* Short laptop screens: keep the stage and its "Scroll for the work" link within the viewport */
	@media (min-width: 861px) and (max-height: 820px) {
		.index {
			padding-top: 96px;
			padding-bottom: 80px;
		}

		.index__preview {
			width: min(100%, calc((100svh - 260px) * 0.75));
		}

		.index__head {
			margin-bottom: 20px;
		}

		.index__row {
			padding: 10px 0;
		}
	}

	@media (max-width: 1100px) {
		.packages__grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 860px) {
		/* The projects follow straight after, so the list would only repeat them */
		.index {
			min-height: 0;
			padding: 112px var(--gutter) 24px;
		}

		.index__cluster {
			grid-template-columns: 1fr;
		}

		.index__cluster > :first-child,
		.index__rows,
		.index__down {
			display: none;
		}

		.index__head {
			margin-bottom: 0;
		}

		.spread {
			padding: 36px 0;
		}

		.spread,
		.how {
			grid-template-columns: 1fr;
			gap: 28px;
		}

		.spread__media,
		.spread__text,
		.spread.spread--flip .spread__media,
		.spread.spread--flip .spread__text,
		.spread--large .spread__media,
		.spread--large .spread__text,
		.spread--wide .spread__media,
		.spread--wide .spread__text,
		.spread__quote,
		.how h2,
		.how__item {
			grid-column: 1;
			grid-row: auto;
		}
	}

	@media (max-width: 560px) {
		.packages__grid {
			grid-template-columns: 1fr;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.index__preview img {
			transition: none;
		}
	}
</style>
