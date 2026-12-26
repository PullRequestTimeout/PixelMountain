<script lang="ts">
	import MediaBlocks from "$lib/components/MediaBlocks.svelte";
	import Lightbox from "$lib/components/Lightbox.svelte";
	import { photosFor, inUse } from "$lib/content/photos";
	import { photographyPackages } from "$lib/content/packages";
	import { getWebsite } from "$lib/content/websites";
	import type { Media, MediaBlock, PhotoItem, PhotoOffer } from "$lib/content/types";
	import { openContact } from "$lib/stores/contact";
	import { reveal } from "$lib/actions/reveal";
	import { stickyFit } from "$lib/actions/stickyFit";

	const shape = (p: PhotoItem) => p.width / p.height;

	// A landscape photo across the full width, then two rows of two, and so on. Portrait photos always
	// go in a row, where they aren't cropped
	function rhythm(items: PhotoItem[]): MediaBlock[] {
		const captioned = items.map((p) => ({
			...p,
			caption: `${p.title}${p.year ? ` · ${p.year}` : ""}`
		}));
		const blocks: MediaBlock[] = [];
		let i = 0;
		while (i < captioned.length) {
			const last = blocks[blocks.length - 1];
			if (blocks.length % 3 === 0 && shape(captioned[i]) > 1) {
				blocks.push({ layout: "full", item: captioned[i++] });
			} else if (i + 1 < captioned.length) {
				blocks.push({ layout: "row", items: [captioned[i], captioned[i + 1]] });
				i += 2;
			} else if (last?.layout === "row") {
				// One left over: it joins the last row
				last.items.push(captioned[i++]);
			} else {
				blocks.push({ layout: "full", item: captioned[i++] });
			}
		}
		return blocks;
	}

	const offers: {
		id: string;
		offer: PhotoOffer;
		title: string;
		description: string;
		cover: PhotoItem;
		items: PhotoItem[];
	}[] = (["events-weddings", "websites"] as const).map((offer) => {
		const items = photosFor(offer);
		return offer === "events-weddings"
			? {
					id: "weddings",
					offer,
					title: "Weddings & events",
					description:
						"Weddings, live music and celebrations, captured from the big moments to the candid ones in between.",
					cover: items[0],
					items
				}
			: {
					id: "websites",
					offer,
					title: "Website photography",
					description:
						"Location, action and product photography made for your website, social media and promotional materials.",
					cover: items[0],
					items
				};
	});

	// "What's included" for weddings and events: to be supplied by the client
	const eventsIncluded: string[] = [];

	const websiteOfferings = [
		"Location & landscape",
		"People, action & lifestyle",
		"Products, artwork & spaces",
		"Video & drone"
	];

	// Covers fill the open panel (380px tall on phones, 68vh above), whichever of its sides is longer
	const coverSizes = (p: PhotoItem) =>
		`(max-width: 860px) max(100vw, ${Math.round(380 * shape(p))}px), max(57vw, ${Math.round(68 * shape(p))}vh)`;

	const inUseProject = getWebsite(inUse.project);

	let activeOffer = $state(0);
	let lightbox: { offer: number; index: number } | null = $state(null);

	function openPhoto(offer: number, media: Media) {
		const index = offers[offer].items.findIndex((p) => "src" in media && p.src === media.src);
		lightbox = { offer, index: Math.max(0, index) };
	}
</script>

<svelte:head>
	<title>Photography | Pixel Mountain Creative</title>
	<meta
		name="description"
		content="Wedding, event and website photography in the West Kootenays of British Columbia, by Pixel Mountain Creative."
	/>
</svelte:head>

<main>
	<div class="wrap">
		<header class="top">
			<h1 class="page-title top__title" data-rise style="--i: 0">Photography</h1>
			<p class="top__intro" data-rise style="--i: 1">
				Weddings, events and website photography in the West Kootenays.
			</p>
		</header>

		<div class="offers" data-rise style="--i: 2">
			{#each offers as offer, i}
				<a
					class="offer"
					class:active={i === activeOffer}
					href="#{offer.id}"
					onmouseenter={() => (activeOffer = i)}
					onfocus={() => (activeOffer = i)}
				>
					<img
						src={offer.cover.src}
						srcset={offer.cover.srcset}
						sizes={coverSizes(offer.cover)}
						alt=""
						width={offer.cover.width}
						height={offer.cover.height}
						loading="eager"
						fetchpriority={i === 0 ? "high" : undefined}
					/>
					<span class="offer__label">
						<span class="offer__title">{offer.title}</span>
						<span class="offer__desc">{offer.description}</span>
						<span class="offer__more">See photos and rates</span>
					</span>
				</a>
			{/each}
		</div>

		{#each offers as offer, o}
			{@const rate = photographyPackages[offer.offer]}
			<section class="offer-section" id={offer.id} aria-labelledby="{offer.id}-title">
				<div class="side">
					<div class="side__inner rv" use:reveal use:stickyFit>
						<h2 class="h2" id="{offer.id}-title">{offer.title}</h2>
						<p class="side__copy">{offer.description}</p>

						{#if offer.offer === "events-weddings"}
							{#if eventsIncluded.length}
								<div class="side__list">
									<p class="mute">What's included</p>
									<ul>
										{#each eventsIncluded as item}
											<li>{item}</li>
										{/each}
									</ul>
								</div>
							{/if}
							<dl>
								<dt class="mute">Recent</dt>
								<dd>Kelly & Alisa Wedding · 2026<br />Tiny Lights · 2026</dd>
								<dt class="mute">Where</dt>
								<dd>West Kootenays, British Columbia</dd>
							</dl>
						{:else}
							<div class="side__list">
								<p class="mute">What we shoot</p>
								<ul>
									{#each websiteOfferings as item}
										<li>{item}</li>
									{/each}
								</ul>
							</div>
						{/if}

						<div class="rate">
							<p class="rate__price">
								{#if rate.from}<span class="mute">From</span>{/if}
								<span class="rate__amount">${rate.price}</span>
								<span class="mute">{rate.unit}</span>
							</p>
							{#if rate.features.length}
								<ul>
									{#each rate.features as feature}
										<li>{feature}</li>
									{/each}
								</ul>
							{/if}
						</div>

						<button
							class="btn"
							aria-haspopup="dialog"
							onclick={() => openContact("media", rate.key)}
						>
							{rate.cta}
							<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
								<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
							</svg>
						</button>
					</div>
				</div>

				<div class="flow">
					<MediaBlocks
						blocks={rhythm(offer.items)}
						compact
						onopen={(media) => openPhoto(o, media)}
					/>

					{#if offer.offer === "websites" && inUseProject}
						<div class="in-use rv" use:reveal>
							<img
								src={inUse.image.src}
								srcset={inUse.image.srcset}
								sizes="(max-width: 860px) 100vw, 26vw"
								alt={inUse.image.alt}
								width={inUse.image.width}
								height={inUse.image.height}
								loading="lazy"
							/>
							<div class="in-use__text">
								<h3>In use: {inUseProject.title}</h3>
								<p>{inUse.blurb}</p>
								<a class="lnk" href="/websites/{inUseProject.slug}">
									See the case study
									<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
										<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.4" />
									</svg>
								</a>
							</div>
						</div>
					{/if}
				</div>
			</section>
		{/each}
	</div>
</main>

{#if lightbox}
	<Lightbox
		items={offers[lightbox.offer].items.map((p, i) => ({
			...p,
			caption: `${p.title}${p.year ? ` · ${p.year}` : ""}`
		}))}
		bind:index={lightbox.index}
		series={offers[lightbox.offer].title}
		onclose={() => (lightbox = null)}
	/>
{/if}

<style>
	main {
		padding-top: 120px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 24px;
		padding-bottom: 40px;
	}

	.top__title {
		/* Half the usual page title on large screens; matches its phone size */
		font-size: 44px;
		font-family: var(--display-font);
		font-weight: 700;
		letter-spacing: -0.07em;
		padding-top: 0.12em;
	}

	.top__intro {
		font-size: 18px;
		color: var(--ink-2);
	}

	/* Offer accordion --------------------------------------------------------------- */

	.offers {
		container-type: inline-size;
		display: flex;
		gap: 10px;
		height: 68vh;
		min-height: 460px;
	}

	.offer {
		position: relative;
		flex: 1 1 0;
		/* Room for the title even while the widths are animating */
		min-width: min(36%, 320px);
		overflow: hidden;
		border-radius: 2px;
		background: var(--surface);
		transition: flex-grow 1.1s var(--ease-out);
	}

	.offer.active {
		flex-grow: 1.5;
	}

	.offer img {
		position: absolute;
		top: 0;
		left: 50%;
		/* Always as wide as the open panel (1.5 of 2.5 shares, less the gap), so the photo is
		   uncovered as the panel widens instead of being rescaled by object-fit */
		width: calc((100cqw - 10px) * 0.6);
		max-width: none;
		height: 100%;
		object-fit: cover;
		translate: -50% 0;
		filter: grayscale(0.85) brightness(0.7);
		transition: filter 1.1s var(--ease-out);
	}

	.offer.active img {
		filter: none;
	}

	.offer__label {
		position: absolute;
		inset: auto 0 0 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		padding: 80px 24px 24px;
		color: #fff;
		background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
	}

	.offer__title {
		font-size: clamp(26px, 3.2vw, 48px);
		font-weight: 500;
		letter-spacing: -0.035em;
		line-height: 1;
	}

	.offer__more {
		font-weight: 500;
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	.offer__desc {
		display: none;
		max-width: 40ch;
	}

	.offer.active .offer__desc {
		display: block;
	}

	/* Sections ------------------------------------------------------------------------ */

	.offer-section {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 0 28px;
		padding: clamp(80px, 10vw, 160px) 0 0;
		scroll-margin-top: 40px;
	}

	/* Space above the CTA's divider, matching the CTA's own padding */
	.offer-section:last-of-type {
		padding-bottom: clamp(64px, 9vw, 140px);
	}

	.side {
		grid-column: 1 / 5;
	}

	.side__inner {
		position: sticky;
		/* Fallback; stickyFit lowers it when the panel is taller than the viewport */
		top: 112px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 16px;
	}

	.side__copy {
		color: var(--ink-2);
	}

	.side__list {
		width: 100%;
	}

	.side__list ul {
		margin-top: 10px;
		list-style: none;
		border-top: 1px solid var(--line);
	}

	.side__list li {
		padding: 8px 0;
		border-bottom: 1px solid var(--line);
	}

	/* The rate block below draws its own top line */
	.side__list li:last-child {
		border-bottom: 0;
	}

	.side dl {
		display: grid;
		grid-template-columns: 70px 1fr;
		gap: 8px 16px;
	}

	.rate {
		width: 100%;
		padding: 18px 0;
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}

	.rate__price {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin-bottom: 12px;
	}

	.rate__price:last-child {
		margin-bottom: 0;
	}

	.rate__amount {
		font-size: 40px;
		font-weight: 500;
		letter-spacing: -0.04em;
		line-height: 1;
	}

	.rate ul {
		display: flex;
		flex-direction: column;
		gap: 6px;
		list-style: none;
		font-size: 15px;
		color: var(--ink-2);
	}

	.rate li {
		display: flex;
		gap: 10px;
	}

	.rate li::before {
		content: "";
		flex: none;
		width: 6px;
		height: 6px;
		margin-top: 9px;
		border-radius: 2px;
		background: var(--accent);
	}

	.flow {
		grid-column: 6 / 13;
	}

	.in-use {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 28px;
		align-items: center;
		margin-top: clamp(32px, 4vw, 56px);
		padding: 24px;
		border: 1px solid var(--line);
		border-radius: 4px;
	}

	.in-use img {
		width: 100%;
		height: auto;
		border-radius: 2px;
	}

	.in-use__text h3 {
		font-size: 22px;
	}

	.in-use__text {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 16px;
	}

	@media (max-width: 860px) {
		.offers {
			flex-direction: column;
			height: auto;
			min-height: 0;
		}

		.offer {
			flex: none;
			min-width: 0;
			height: 220px;
			transition: height 1.1s var(--ease-out);
		}

		.offer.active {
			height: 380px;
		}

		.offer img {
			width: 100%;
		}

		.offer-section {
			grid-template-columns: 1fr;
			gap: 48px;
		}

		.side,
		.flow {
			grid-column: 1;
		}

		.side__inner {
			position: static;
		}

		.in-use {
			grid-template-columns: 1fr;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.offer,
		.offer img {
			transition: none;
		}
	}
</style>
