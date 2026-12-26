<script lang="ts">
	import Logo from "$lib/components/Logo.svelte";
	import { websites } from "$lib/content/websites";
	import { photos } from "$lib/content/photos";
	import { openContact } from "$lib/stores/contact";
	import type { Img } from "$lib/content/types";
	import { onMount } from "svelte";

	type Tile = Img & { video?: string; href: string; title: string; category: string; meta: string };

	// Featured websites and photos, interleaved so neither clusters. Each website shows its clips
	// (or its cover): every site's first clip comes round before any site's second.
	const featuredSites = websites.filter((w) => w.featuredOnHome);
	const siteTiles: Tile[] = [0, 1].flatMap((n) =>
		featuredSites.flatMap((site) => {
			const clip = site.clips?.[n];
			if (!clip && n > 0) return [];
			return {
				...(clip?.poster ?? site.cover),
				video: clip?.video,
				href: `/websites/${site.slug}`,
				title: site.title,
				category: "Websites",
				meta: `${site.services.join(" · ")} · ${site.year}`
			};
		})
	);
	const photoTiles: Tile[] = photos
		.filter((p) => p.featuredOnHome)
		.map((photo) => ({
			...photo,
			href: photo.offer === "events-weddings" ? "/photography#weddings" : "/photography#websites",
			category: "Photography",
			meta: [
				photo.offer === "events-weddings" ? "Weddings & events" : "Website photography",
				photo.year
			]
				.filter(Boolean)
				.join(" · ")
		}));
	// Spread by position: each tile sits at its fraction of the way through its own list
	const spread = (list: Tile[]) => list.map((tile, i) => ({ tile, at: (i + 0.5) / list.length }));
	// Photos from the same shoot are spread out separately, so they don't sit together
	const shoots = [...new Set(photoTiles.map((p) => p.title))].map((title) =>
		photoTiles.filter((p) => p.title === title)
	);
	const tiles: Tile[] = [siteTiles, ...shoots]
		.flatMap(spread)
		.sort((a, b) => a.at - b.at)
		.map(({ tile }) => tile);

	// Lane layout: left offset and width (%), and how fast each lane moves relative to the others
	const LANES = [
		{ left: 2, width: 12, speed: 0.55 },
		{ left: 18, width: 16, speed: 0.85 },
		{ left: 40.5, width: 10.5, speed: 0.38 },
		{ left: 56, width: 15, speed: 1 },
		{ left: 75, width: 11.5, speed: 0.62 },
		{ left: 89.5, width: 9, speed: 0.78 }
	];
	// The fewest tiles that make a lane's set taller than the screen, so a tile and its looped copy are
	// never both in view
	const PER_LANE = 5;

	// Tiles go round-robin across lanes, each in one lane only so nothing shows twice at once. They're
	// reused only if there aren't enough to fill every lane.
	// Gaps (vh) and nudges (px) vary deterministically so server and client render the same.
	const lanes = LANES.map((lane, l) => {
		const own = Math.ceil((tiles.length - l) / LANES.length);
		const count = Math.max(PER_LANE, own);
		const laneTiles = Array.from({ length: count }, (_, i) => {
			const tile = tiles[(i * LANES.length + l) % tiles.length];
			return {
				tile,
				gap: 14 + ((i * 37 + l * 11) % 25),
				nudge: -24 + ((i * 53 + l * 17) % 53)
			};
		});
		return { ...lane, tiles: laneTiles };
	});

	let stage: HTMLElement;
	let laneEls: HTMLElement[] = [];
	let hovered: Tile | null = $state(null);
	let clock = $state({ hh: "--", mm: "--", period: "" });
	let showIntro = $state(true);
	let introPlaying = $state(false);
	// The drift stops while paused or while anything in the stage has keyboard focus
	let paused = $state(false);
	let focusInside = false;
	// Clips play only while on screen, and never with reduced motion (their posters show instead)
	const onScreen = new Set<HTMLVideoElement>();
	const play = (video: HTMLVideoElement) => video.play().catch(() => {});

	function toggleMotion() {
		paused = !paused;
		onScreen.forEach((video) => (paused ? video.pause() : play(video)));
	}

	// Movement state lives outside runes: it changes every frame and only touches styles
	let y = 0;
	let v = 0;
	let halves: number[] = [];
	// Per-lane extra offset, eased towards its goal, so a focused tile's lane can bring it to the centre
	let shift = LANES.map(() => 0);
	let shiftGoal = LANES.map(() => 0);
	let dragging = false;
	let lastY = 0;
	let startY = 0;
	let moved = false;

	const clamp = (n: number) => Math.max(-45, Math.min(45, n));

	let focused: { tile: HTMLElement; lane: number } | null = null;

	function measure() {
		halves = laneEls.map((el) => el.scrollHeight / 2);
		// Lazy images change the lane's height, so keep a focused tile centred as they load
		if (focused) centreTile(focused.tile, focused.lane);
	}

	function onWheel(event: WheelEvent) {
		event.preventDefault();
		v = clamp(v + event.deltaY * 0.06);
	}

	function onPointerDown(event: PointerEvent) {
		dragging = true;
		moved = false;
		lastY = startY = event.clientY;
	}

	function onPointerMove(event: PointerEvent) {
		if (!dragging) return;
		v = clamp(v + (lastY - event.clientY) * 0.22);
		lastY = event.clientY;
		if (Math.abs(event.clientY - startY) > 6) moved = true;
	}

	function onPointerUp() {
		dragging = false;
	}

	// A drag that ends over a tile shouldn't open it
	function onClickCapture(event: MouseEvent) {
		if (!moved) return;
		event.preventDefault();
		event.stopPropagation();
		moved = false;
	}

	function onKeydown(event: KeyboardEvent) {
		const nudges: Record<string, number> = {
			ArrowDown: 12,
			ArrowUp: -12,
			PageDown: 40,
			PageUp: -40
		};
		if (!(event.key in nudges)) return;
		event.preventDefault();
		v = clamp(v + nudges[event.key]);
	}

	// Moves a tile's lane so the tile sits at the centre of the stage. Only the copy that can be
	// focused is used, so its goal offset stays within the first set (0 to half).
	function centreTile(tile: HTMLElement, l: number) {
		const half = halves[l];
		if (!half) return;
		const goal = Math.max(0, tile.offsetTop + tile.offsetHeight / 2 - stage.clientHeight / 2);
		const raw = y * LANES[l].speed + shiftGoal[l];
		let delta = goal - (((raw % half) + half) % half);
		// Take the short way round the loop
		if (delta > half / 2) delta -= half;
		if (delta < -half / 2) delta += half;
		shiftGoal[l] += delta;
		v = 0;
	}

	onMount(() => {
		laneEls = Array.from(stage.querySelectorAll<HTMLElement>(".lane"));
		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		const drift = reduce ? 0 : 0.45;
		const decay = reduce ? 0 : 0.92;
		const ease = reduce ? 1 : 0.14;

		// Intro plays once per session (the head script hides it on repeat visits).
		// ?intro forces it to play, for reviewing it.
		const forceIntro = new URLSearchParams(location.search).has("intro");
		let introSeen = reduce;
		try {
			introSeen ||= !forceIntro && sessionStorage.getItem("pm-intro") === "1";
			sessionStorage.setItem("pm-intro", "1");
		} catch {
			introSeen = true;
		}
		const endIntro = () => {
			showIntro = false;
			// Keeps it hidden on later client-side visits to this page
			document.documentElement.classList.add("intro-seen");
		};
		let introTimer: ReturnType<typeof setTimeout> | undefined;
		if (introSeen) {
			endIntro();
		} else {
			introPlaying = true;
			introTimer = setTimeout(endIntro, 3200);
		}

		let raf = 0;
		const tick = () => {
			y += (paused || focusInside ? 0 : drift) + v;
			v *= decay;
			laneEls.forEach((el, i) => {
				const half = halves[i];
				if (!half) return;
				shift[i] += (shiftGoal[i] - shift[i]) * ease;
				let offset = (y * LANES[i].speed + shift[i]) % half;
				if (offset < 0) offset += half;
				el.style.transform = `translate3d(0, ${-offset}px, 0)`;
			});
			raf = requestAnimationFrame(tick);
		};

		// Re-measure when images load or the window resizes
		const resizeObserver = new ResizeObserver(measure);
		laneEls.forEach((el) => resizeObserver.observe(el));
		measure();
		raf = requestAnimationFrame(tick);

		const clipObserver = new IntersectionObserver((entries) => {
			for (const { target, isIntersecting } of entries) {
				const video = target as HTMLVideoElement;
				if (isIntersecting) {
					onScreen.add(video);
					if (!paused) play(video);
				} else {
					onScreen.delete(video);
					video.pause();
				}
			}
		});
		if (!reduce) stage.querySelectorAll("video").forEach((video) => clipObserver.observe(video));

		const onVisibility = () => {
			cancelAnimationFrame(raf);
			if (!document.hidden) raf = requestAnimationFrame(tick);
		};
		document.addEventListener("visibilitychange", onVisibility);

		// Wheel needs a non-passive listener to stop the page bouncing
		stage.addEventListener("wheel", onWheel, { passive: false });

		// en-US for "PM" (en-CA gives "p.m.")
		const formatter = new Intl.DateTimeFormat("en-US", {
			timeZone: "America/Vancouver",
			hour: "numeric",
			minute: "2-digit",
			hourCycle: "h12"
		});
		const updateClock = () => {
			const parts = formatter.formatToParts(new Date());
			clock = {
				hh: parts.find((p) => p.type === "hour")?.value ?? "--",
				mm: parts.find((p) => p.type === "minute")?.value ?? "--",
				period: parts.find((p) => p.type === "dayPeriod")?.value ?? ""
			};
		};
		updateClock();
		const clockTimer = setInterval(updateClock, 10000);

		return () => {
			cancelAnimationFrame(raf);
			resizeObserver.disconnect();
			clipObserver.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
			stage.removeEventListener("wheel", onWheel);
			clearInterval(clockTimer);
			clearTimeout(introTimer);
		};
	});
</script>

<svelte:head>
	<title>Pixel Mountain Creative | Websites & photography in British Columbia</title>
	<meta
		name="description"
		content="Pixel Mountain Creative is a boutique digital agency in Rossland, British Columbia, making custom websites, eCommerce and photography for businesses in the West Kootenays."
	/>
	<!-- Hide the intro before first paint if it already played this session -->
	{@html `<script>try{if((sessionStorage.getItem("pm-intro")==="1"&&!new URLSearchParams(location.search).has("intro"))||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("intro-seen")}catch(e){}</script>`}
</svelte:head>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerUp}
/>

<!-- The stage is focusable like a native scroll area, so keyboard users can move the mosaic -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<main
	class="stage"
	class:intro-playing={introPlaying}
	bind:this={stage}
	tabindex="0"
	aria-label="Endless mosaic of selected work. Use the arrow keys to scroll."
	onpointerdown={onPointerDown}
	onclickcapture={onClickCapture}
	onkeydown={onKeydown}
	onfocusin={(e) => (focusInside = (e.target as Element).matches(":focus-visible"))}
	onfocusout={() => (focusInside = false)}
>
	<!-- First in the page, so keyboard users reach the actions before the mosaic -->
	<div class="pitch">
		<div class="pitch__text">
			<h1 class="pitch__title">Websites and photography for businesses in the West Kootenays</h1>
			<p class="pitch__sub">We're a small creative agency in Rossland, British Columbia.</p>
		</div>
		<div class="pitch__actions">
			<a class="btn" href="/websites">See websites</a>
			<button class="btn btn--line" aria-haspopup="dialog" onclick={() => openContact()}>
				Get in touch
			</button>
		</div>
	</div>

	{#each lanes as lane, l}
		<div
			class="lane"
			class:lane--wide-only={l === 2 || l === 4 || l === 5}
			style:--left="{lane.left}%"
			style:--width="{lane.width}%"
			style:--delay="{l * 110}ms"
		>
			<div class="lane__in">
				<!-- Two identical sets so the lane can loop seamlessly. Repeats are hidden from assistive tech -->
				{#each [0, 1] as copy}
					{#each lane.tiles as { tile, gap, nudge }, i}
						{@const repeat = copy === 1 || i * LANES.length + l >= tiles.length}
						<a
							class="tile"
							href={tile.href}
							style:margin-top="{gap}vh"
							style:translate="{nudge}px 0"
							draggable="false"
							aria-hidden={repeat ? "true" : undefined}
							tabindex={repeat ? -1 : undefined}
							onmouseenter={() => (hovered = tile)}
							onmouseleave={() => (hovered = null)}
							onfocus={(e) => {
								hovered = tile;
								// Pressing the mouse also focuses a tile; moving it then would lose the click
								if (!e.currentTarget.matches(":focus-visible")) return;
								focused = { tile: e.currentTarget, lane: l };
								centreTile(e.currentTarget, l);
							}}
							onblur={() => {
								hovered = null;
								focused = null;
							}}
						>
							<img
								src={tile.src}
								srcset={tile.srcset}
								sizes="(max-width: 720px) 38vw, {lane.width}vw"
								alt={repeat ? "" : `${tile.title}: ${tile.alt}`}
								width={tile.width}
								height={tile.height}
								loading={i < 2 && copy === 0 ? "eager" : "lazy"}
								decoding="async"
								draggable="false"
							/>
							<!-- Covers its poster image once it plays; the image carries the alt text -->
							{#if tile.video}
								<video
									src={tile.video}
									muted
									loop
									playsinline
									disablepictureinpicture
									preload="none"
									tabindex="-1"
									aria-hidden="true"
								></video>
							{/if}
							<span class="tile__cap label">{tile.category}</span>
						</a>
					{/each}
				{/each}
			</div>
		</div>
	{/each}

	<div class="center" aria-live="polite">
		{#if hovered}
			{#key hovered}
				<div class="center__cap">
					<span class="label">{hovered.category}</span>
					<span class="center__title">{hovered.title}</span>
					<span class="label center__meta">{hovered.meta}</span>
				</div>
			{/key}
		{/if}
	</div>

	<div class="corner label">
		<button class="label motion-toggle" onclick={toggleMotion}>
			{paused ? "Play" : "Pause"} motion
		</button>
		<div>Rossland {clock.hh}<span class="blink">:</span>{clock.mm}{clock.period} PT</div>
		<div class="corner__dim">49.08°N 117.80°W · 1,023 m</div>
	</div>
</main>

{#if showIntro}
	<div class="intro" aria-hidden="true">
		<div class="intro__mark">
			<Logo wordmark={false} pixelClass="intro-pixel" />
		</div>
		<div class="intro__count label">LOADING <b class="intro__n"></b></div>
	</div>
{/if}

<style>
	.stage {
		position: relative;
		height: 100svh;
		min-height: 620px;
		overflow: clip;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.stage:active {
		cursor: grabbing;
	}

	.stage:focus-visible {
		outline-offset: -6px;
	}

	.lane {
		position: absolute;
		top: 0;
		left: var(--left);
		width: var(--width);
		will-change: transform;
	}

	.lane__in {
		/* Contains the first tile's margin, so offsetTop is right when centring a focused tile */
		display: flow-root;
		animation: lane-in 1.8s var(--ease-out) both;
		animation-delay: calc(0.1s + var(--delay));
	}

	.intro-playing .lane__in {
		animation-delay: calc(2.3s + var(--delay));
	}

	@keyframes lane-in {
		from {
			opacity: 0;
			transform: translateY(22vh);
		}
	}

	.tile {
		position: relative;
		display: block;
		transition: opacity 0.55s var(--ease-out);
	}

	.tile img,
	.tile video {
		width: 100%;
		height: auto;
		border-radius: 2px;
		transition: transform 1s var(--ease-out);
	}

	.tile img {
		background: var(--surface);
	}

	.tile video {
		position: absolute;
		inset: 0;
		height: 100%;
		pointer-events: none;
	}

	.tile__cap {
		position: absolute;
		left: 0;
		top: calc(100% + 8px);
		white-space: nowrap;
		opacity: 0;
		transform: translateY(-6px);
		transition:
			opacity 0.4s var(--ease-out),
			transform 0.4s var(--ease-out);
	}

	.tile:hover :is(img, video),
	.tile:focus-visible :is(img, video) {
		transform: scale(1.04);
	}

	.tile:hover .tile__cap,
	.tile:focus-visible .tile__cap {
		opacity: 1;
		transform: none;
	}

	.stage:has(.tile:hover) .tile:not(:hover),
	.stage:has(.tile:focus-visible) .tile:not(:focus-visible) {
		opacity: 0.22;
	}

	.center {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: grid;
		place-items: center;
		padding: 0 24px;
		text-align: center;
		color: var(--ink);
		pointer-events: none;
	}

	.center__cap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		animation: cap-in 0.55s var(--ease-out) both;
	}

	/* The project name matches the size of the statement it replaces */
	.center__title,
	.pitch__title {
		font-size: clamp(28px, 2.8vw, 40px);
		letter-spacing: -0.035em;
		line-height: 1.08;
		text-wrap: balance;
	}

	.center__title {
		font-weight: 500;
	}

	.center__meta,
	.corner__dim {
		color: var(--ink-2);
		transition: color 0.7s var(--ease-io);
	}

	@keyframes cap-in {
		from {
			opacity: 0;
			transform: translateY(14px);
			filter: blur(6px);
		}
	}

	/* The photos fade into the page colour behind the text: a pool behind the statement
	   (.pitch::before) and a smaller one in the corner for the clock and motion button. Each is a
	   blurred, rounded --bg shape rather than a gradient, because gradients can't ease between themes.
	   They run past the screen edges so only their inner sides fade.
	   They take the pointer, so tiles under them can't be hovered or opened. The blur doesn't change
	   the hit area, which ends halfway through the fade. */
	.stage::after,
	.pitch::before {
		--blur: 40px;
		--overrun: calc(-3 * var(--blur));
		content: "";
		position: absolute;
		background-color: var(--bg);
		filter: blur(var(--blur));
		transition: background-color 0.7s var(--ease-io);
	}

	/* On the stage rather than .corner, so it stays under the statement where the two are close */
	.stage::after {
		right: var(--overrun);
		bottom: var(--overrun);
		z-index: 2;
		width: calc(var(--gutter) + 270px - var(--overrun));
		height: calc(172px + var(--cookie-space, 0px) - var(--overrun));
		border-top-left-radius: 140px;
	}

	.pitch,
	.corner {
		--bottom: 28px;
		position: absolute;
		z-index: 4;
		bottom: calc(var(--bottom) + var(--cookie-space, 0px));
		pointer-events: none;
		animation: fade-in 1s var(--ease-out) 0.4s both;
	}

	.intro-playing .pitch,
	.intro-playing .corner {
		animation-delay: 2.4s;
	}

	.pitch {
		left: var(--gutter);
		max-width: clamp(480px, 48%, 600px);
	}

	.pitch::before {
		z-index: -1;
		inset: -70px -90px calc(var(--overrun) - var(--bottom) - var(--cookie-space, 0px))
			calc(var(--overrun) - var(--gutter));
		border-top-right-radius: 180px;
		pointer-events: auto;
	}

	/* Gives way to the title of the hovered or focused project; the actions stay put */
	.pitch__text {
		transition: opacity 0.4s var(--ease-out);
	}

	.stage:has(.tile:hover) .pitch__text,
	.stage:has(.tile:focus-visible) .pitch__text {
		opacity: 0;
	}

	.pitch__sub {
		margin-top: 12px;
		font-size: 17px;
		color: var(--ink-2);
		transition: color 0.7s var(--ease-io);
	}

	.pitch__actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 24px;
	}

	.pitch__actions > * {
		pointer-events: auto;
	}

	.corner {
		right: var(--gutter);
		text-align: right;
	}

	.motion-toggle {
		min-height: 44px;
		margin-bottom: 2px;
		pointer-events: auto;
	}

	/* Nothing drifts with reduced motion, so there's nothing to pause */
	@media (prefers-reduced-motion: reduce) {
		.motion-toggle {
			display: none;
		}
	}

	.blink {
		animation: blink 1.2s steps(1) infinite;
	}

	@keyframes blink {
		50% {
			opacity: 0.2;
		}
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}

	/* Intro ---------------------------------------------------------------- */

	.intro {
		position: fixed;
		inset: 0;
		z-index: 150;
		display: grid;
		place-content: center;
		justify-items: center;
		background: var(--bg);
		color: var(--ink);
		clip-path: inset(0 0 0 0);
		animation: intro-out 1.05s var(--ease-io) 2.05s forwards;
	}

	:global(html.intro-seen) .intro {
		display: none;
	}

	@keyframes intro-out {
		to {
			clip-path: inset(0 0 100% 0);
		}
	}

	.intro__mark {
		zoom: 2;
	}

	.intro__mark :global(.intro-pixel) {
		animation: pixel-in 0.6s var(--ease-io) both;
	}

	.intro__mark :global(.intro-pixel:nth-child(1)) {
		animation-delay: 0.08s;
	}
	.intro__mark :global(.intro-pixel:nth-child(2)) {
		animation-delay: 0.16s;
	}
	.intro__mark :global(.intro-pixel:nth-child(3)) {
		animation-delay: 0.24s;
	}
	.intro__mark :global(.intro-pixel:nth-child(4)) {
		animation-delay: 0.32s;
	}
	.intro__mark :global(.intro-pixel:nth-child(5)) {
		animation-delay: 0.4s;
	}
	.intro__mark :global(.intro-pixel:nth-child(6)) {
		animation-delay: 0.48s;
	}
	.intro__mark :global(.intro-pixel:nth-child(7)) {
		animation-delay: 0.56s;
	}
	.intro__mark :global(.intro-pixel:nth-child(8)) {
		animation-delay: 0.64s;
	}
	.intro__mark :global(.intro-pixel:nth-child(9)) {
		animation-delay: 0.72s;
	}
	.intro__mark :global(.intro-pixel:nth-child(10)) {
		animation-delay: 0.8s;
	}
	.intro__mark :global(.intro-pixel:nth-child(11)) {
		animation-delay: 0.88s;
	}
	.intro__mark :global(.intro-pixel:nth-child(12)) {
		animation-delay: 0.96s;
	}

	@keyframes pixel-in {
		from {
			opacity: 0;
		}
	}

	.intro__count {
		position: absolute;
		right: var(--gutter);
		bottom: 24px;
		display: flex;
		gap: 10px;
		color: var(--mute);
	}

	/* 00 to 100 counter driven by an animated custom property */
	@property --n {
		syntax: "<integer>";
		inherits: false;
		initial-value: 0;
	}

	.intro__n {
		color: var(--ink);
		font-weight: 500;
		animation: count 1.75s var(--ease-io) 0.15s both;
		counter-reset: n var(--n);
	}

	.intro__n::after {
		content: counter(n, decimal-leading-zero);
	}

	@keyframes count {
		from {
			--n: 0;
		}
		to {
			--n: 100;
		}
	}

	@media (max-width: 720px) {
		.lane:nth-child(2) {
			--left: -6% !important;
			--width: 34% !important;
		}

		.lane:nth-child(3) {
			--left: 33% !important;
			--width: 30% !important;
		}

		.lane:nth-child(5) {
			--left: 68% !important;
			--width: 38% !important;
		}

		.lane--wide-only {
			display: none;
		}

		/* The motion button and clock become one row under the statement */
		.pitch {
			right: var(--gutter);
			--bottom: 72px;
			max-width: none;
		}

		/* The text reaches the right edge here, so the curve mostly happens off screen */
		.pitch::before {
			right: -140px;
			border-top-right-radius: 140px;
		}

		.corner {
			left: var(--gutter);
			--bottom: 12px;
			display: flex;
			justify-content: space-between;
			align-items: center;
		}

		.motion-toggle {
			margin-bottom: 0;
		}

		.corner__dim {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lane__in,
		.pitch,
		.corner,
		.center__cap,
		.blink {
			animation: none;
		}

		.intro {
			display: none;
		}
	}
</style>
