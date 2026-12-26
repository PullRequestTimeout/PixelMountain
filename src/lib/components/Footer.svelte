<script lang="ts">
	import Logo from "$lib/components/Logo.svelte";
	import Icon from "$lib/components/Icon.svelte";
	import { cookieBanner } from "$lib/stores/uiStore";
	import { openContact } from "$lib/stores/contact";
	import { page } from "$app/state";

	// Made from the SVGs in static/assets/vectors by `npm run images`
	const artwork = "/assets/optimized/vectors/mountain-wireframe";

	const links = [
		{ href: "/websites", label: "Websites" },
		{ href: "/photography", label: "Photography" },
		{ href: "/about", label: "About" }
	];
	const isCurrent = (href: string) => page.url.pathname.startsWith(href);

	let year = new Date().getFullYear();
	function showCookieBanner() {
		cookieBanner.set(true);
		localStorage.setItem("cookieBannerAccepted", "false");
	}
</script>

<footer class="site-footer">
	<!-- Lazy images rather than a CSS background, so the artwork waits until the footer is near.
	     Both themes' versions are there so they can fade into each other when the theme changes -->
	{#each ["", "-light"] as variant}
		<img
			class="artwork"
			class:artwork--light={variant}
			src="{artwork}{variant}-1920.webp"
			srcset={[1280, 1920, 2560].map((w) => `${artwork}${variant}-${w}.webp ${w}w`).join(", ")}
			sizes="(max-width: 860px) 1400px, 100vw"
			alt=""
			width="765"
			height="393"
			loading="lazy"
			decoding="async"
		/>
	{/each}
	<div class="footer__main">
		<div class="heading">
			<a href="/" class="logo-link" aria-label="Pixel Mountain home">
				<div class="logo-container"><Logo /></div>
			</a>
			<p class="tagline"><em>Based in the West Kootenays of Beautiful British Columbia</em></p>
		</div>
		<nav class="quick-links" aria-labelledby="footer-quick-links">
			<h3 id="footer-quick-links" class="label mute">Quick Links</h3>
			<div class="quick-links__links">
				{#each links as link}
					<a href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined}
						>{link.label}</a
					>
				{/each}
				<button aria-haspopup="dialog" onclick={() => openContact()}>Contact</button>
			</div>
		</nav>
		<div class="socials">
			<!-- Icons sit inside the links so they share the hover colour -->
			<a class="socials__link" href="mailto:hello@pixelmountain.ca">
				<Icon name="mail" color="currentColor" size="16" />hello@pixelmountain.ca
			</a>
			<a class="socials__link" href="https://www.instagram.com/pixelmountaincreative/">
				<Icon name="insta" color="currentColor" size="16" />@pixelmountaincreative
			</a>
		</div>
	</div>
	<div class="divider-line"></div>
	<div class="footer__secondary label">
		<div class="legal">
			<a href="/privacy-policy" aria-current={isCurrent("/privacy-policy") ? "page" : undefined}
				>Privacy Policy</a
			>
			<button onclick={showCookieBanner}>Cookie Disclaimer</button>
		</div>
		<p class="copy">&copy; {year} Pixel Mountain Creative</p>
	</div>
</footer>

<style>
	/* The pre-redesign footer layout, on the redesign's type scale, spacing and theme colours */
	footer {
		display: flex;
		flex-direction: column;
		gap: 28px;
		/* --cookie-space keeps the legal row clear of the cookie banner while it shows */
		padding: clamp(64px, 9vw, 120px) var(--gutter) calc(28px + var(--cookie-space, 0px));
		color: var(--ink);
		position: relative;
		isolation: isolate;
	}

	.artwork {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		object-fit: cover;
		/* In step with the page's own colour change */
		transition: opacity 0.7s var(--ease-io);
	}

	.artwork--light,
	:global([data-theme="light"]) .artwork:not(.artwork--light) {
		opacity: 0;
	}

	:global([data-theme="light"]) .artwork--light {
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.artwork {
			transition: none;
		}
	}

	.footer__main {
		display: flex;
		flex-direction: column;
		gap: 32px;
	}

	footer a,
	footer button {
		text-align: left;
		transition: color 0.3s;
	}

	@media (hover: hover) {
		footer a:hover,
		footer button:hover {
			color: var(--link);
		}
	}

	.divider-line {
		width: 100%;
		border-bottom: 2px solid var(--ink);
	}

	.heading {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.logo-link {
		align-self: flex-start;
	}

	/* zoom (not scale) so the layout box shrinks too and never overflows small screens */
	.logo-container {
		zoom: 0.75;
	}

	.tagline {
		max-width: 34ch;
		color: var(--ink-2);
	}

	.quick-links {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.quick-links h3 {
		letter-spacing: 0.06em;
	}

	.quick-links__links {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 24px;
	}

	.quick-links__links a,
	.quick-links__links button,
	.socials__link {
		font-weight: 500;
	}

	.socials {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}

	.socials__link {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.footer__secondary {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.legal {
		display: flex;
		justify-content: space-between;
		gap: 20px;
	}

	.footer__secondary a,
	.footer__secondary button {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
	}

	/* Full-size touch targets on touch screens; the rows space out to match */
	@media (pointer: coarse) {
		.quick-links__links a,
		.quick-links__links button,
		.socials__link,
		.footer__secondary a,
		.footer__secondary button {
			display: inline-flex;
			align-items: center;
			min-height: 44px;
		}

		.quick-links__links,
		.socials {
			row-gap: 0;
		}
	}

	@media (min-width: 640px) {
		.logo-container {
			zoom: 1;
		}

		.quick-links__links {
			gap: 6px 32px;
		}

		.socials {
			flex-direction: row;
			justify-content: space-between;
		}
	}

	@media (min-width: 768px) {
		.heading {
			flex-direction: row;
			justify-content: space-between;
			align-items: center;
			gap: 32px;
		}

		.footer__secondary {
			flex-direction: row-reverse;
			justify-content: space-between;
			align-items: center;
		}

		.legal {
			justify-content: flex-end;
		}
	}

	@media (min-width: 1024px) {
		.footer__main {
			flex-direction: row;
			justify-content: space-between;
		}

		.heading {
			flex-direction: column;
			align-items: flex-start;
			gap: 12px;
		}

		.quick-links__links {
			display: grid;
			grid-template-columns: repeat(2, auto);
			gap: 8px 32px;
		}

		.socials {
			flex-direction: column;
			justify-content: flex-start;
			/* Lines the first link up with the first Quick Links row */
			padding-top: 28px;
		}
	}
</style>
