<script lang="ts">
	import Logo from "$lib/components/Logo.svelte";
	import ThemeToggle from "$lib/components/ThemeToggle.svelte";
	import { openContact } from "$lib/stores/contact";
	import { page } from "$app/state";
	import { slide } from "svelte/transition";

	const links = [
		{ href: "/websites", label: "Websites" },
		{ href: "/photography", label: "Photography" },
		{ href: "/about", label: "About" }
	];

	// /websites/[slug] keeps "Websites" active. Home is reached through the logo.
	const isCurrent = (href: string) => page.url.pathname.startsWith(href);

	//Hamburger menu logic
	let isOpen = $state(false);
	// The links fade out quickly before the drawer slides away
	let closing = $state(false);
	let hamburger: HTMLButtonElement;

	// The drawer is modal: the page behind it can't be scrolled or tabbed into.
	// Released as soon as closing starts, so the contact panel can set its own inert state.
	function lockPage(locked: boolean) {
		document
			.querySelectorAll<HTMLElement>("main, .site-cta, .site-footer")
			.forEach((el) => (el.inert = locked));
		document.documentElement.style.overflow = locked ? "hidden" : "";
	}

	function closeMenu() {
		if (!isOpen || closing) return;
		lockPage(false);
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
			isOpen = false;
			return;
		}
		closing = true;
		setTimeout(() => {
			isOpen = false;
			closing = false;
		}, 150);
	}

	const handleMenu = () => {
		if (isOpen) closeMenu();
		else {
			isOpen = true;
			lockPage(true);
		}
	};

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== "Escape" || !isOpen) return;
		closeMenu();
		hamburger.focus();
	}

	function handleContact() {
		closeMenu();
		openContact();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#snippet navLinks()}
	{#each links as link, i}
		<li style:--i={i}>
			<a
				href={link.href}
				class="navbar__link"
				aria-current={isCurrent(link.href) ? "page" : undefined}
				onclick={closeMenu}
			>
				<span class="roll"><span data-t={link.label}>{link.label}</span></span>
			</a>
		</li>
	{/each}
	<li style:--i={links.length}>
		<button class="navbar__link" aria-haspopup="dialog" onclick={handleContact}>
			<span class="roll"><span data-t="Contact">Contact</span></span>
		</button>
	</li>
{/snippet}

<header class="navbar">
	<a href="/" class="navbar__logo" aria-label="Pixel Mountain home" onclick={closeMenu}>
		<Logo scale={0.5} />
	</a>
	<nav class="navbar__nav" aria-label="Main">
		<ul class="navbar__link-list big-screens">
			{@render navLinks()}
		</ul>
	</nav>
	<div class="navbar__controls">
		<ThemeToggle />
		<button
			aria-label="Menu"
			aria-expanded={isOpen}
			aria-controls="mobile-menu"
			onclick={handleMenu}
			bind:this={hamburger}
			class="hamburger"
		>
			<div class:active={isOpen}></div>
		</button>
	</div>
	{#if isOpen}
		<nav
			id="mobile-menu"
			class="navbar__drawer"
			class:closing
			aria-label="Main"
			transition:slide={{ duration: 400, axis: "x" }}
		>
			<ul class="navbar__link-list">
				{@render navLinks()}
			</ul>
		</nav>
	{/if}
</header>

<style>
	.navbar {
		position: fixed;
		z-index: 50;
		top: 0;
		left: 0;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		width: 100%;
		min-height: 72px;
		padding: 0 var(--gutter);
		background-color: color-mix(in srgb, var(--bg) 75%, transparent);
		backdrop-filter: blur(12px);
		color: var(--ink);
		transition:
			background-color 0.7s var(--ease-io),
			color 0.7s var(--ease-io);
	}

	.navbar__logo {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		min-height: 44px;
	}

	ul {
		display: flex;
		align-items: center;
		gap: 20px;
		list-style-type: none;
	}

	.navbar__link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 6px;
		font-size: 15px;
		font-weight: 500;
		letter-spacing: -0.01em;
		opacity: 0.75;
		transition: opacity 0.35s var(--ease-out);
	}

	.navbar__link[aria-current="page"] {
		opacity: 1;
		font-weight: 700;
	}

	@media (hover: hover) {
		.navbar__link:hover {
			opacity: 1;
		}
	}

	.navbar__nav {
		margin-left: auto;
	}

	.navbar__controls {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 12px;
	}

	ul.big-screens {
		display: none;
	}

	.navbar__drawer {
		position: absolute;
		top: 0;
		right: 0;
		z-index: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100vw;
		max-width: 375px;
		height: 100svh;
		background-color: var(--bg-2);
		border-left: 1px solid var(--line);
	}

	.navbar__drawer ul {
		flex-direction: column;
		align-items: stretch;
		gap: 0;
		width: min(240px, 70%);
	}

	/* Links fade in one after another once the drawer has slid open */
	.navbar__drawer li {
		display: flex;
		justify-content: center;
		padding: 10px 0;
		animation: drawer-fade 0.5s var(--ease-io) both;
		animation-delay: calc(250ms + var(--i) * 80ms);
	}

	.navbar__drawer.closing li {
		animation: drawer-fade-out 0.15s var(--ease-io) forwards;
	}

	@keyframes drawer-fade-out {
		to {
			opacity: 0;
		}
	}

	.navbar__drawer li + li {
		border-top: 1px solid var(--line);
	}

	@keyframes drawer-fade {
		from {
			opacity: 0;
		}
	}

	.navbar__drawer .navbar__link {
		font-size: 24px;
		letter-spacing: -0.03em;
	}

	@media (prefers-reduced-motion: reduce) {
		.navbar__drawer li {
			animation: none;
		}
	}

	button.hamburger {
		display: flex;
		justify-content: center;
		align-items: center;
		position: relative;
		border-radius: 50%;
		width: 44px;
		aspect-ratio: 1;
		/* Keeps the 44px touch target but lines the visible icon up with the gutter */
		margin-right: -11px;
	}

	button.hamburger div {
		display: flex;
		justify-content: center;
		align-items: center;
		position: relative;
		width: 50%;
	}

	button.hamburger div,
	button.hamburger div::after,
	button.hamburger div::before {
		background-color: currentColor;
		height: 3px;
		border-radius: 2px;
		transition-duration: 200ms;
	}

	button.hamburger div::after,
	button.hamburger div::before {
		content: "";
		position: absolute;
		width: 100%;
	}

	button.hamburger div::after {
		transform: translateY(-0.4rem);
	}

	button.hamburger div::before {
		transform: translateY(0.4rem);
	}

	button.hamburger div.active {
		background-color: transparent;
	}

	button.hamburger div.active::before,
	button.hamburger div.active::after {
		background-color: currentColor;
	}

	button.hamburger div.active::before {
		transform: rotate(45deg);
	}

	button.hamburger div.active::after {
		transform: rotate(-45deg);
	}

	@media (min-width: 768px) {
		/* Multiplies the Logo's own scale: 20% bigger on larger screens */
		.navbar__logo {
			zoom: 1.2;
		}

		.navbar__drawer,
		button.hamburger {
			display: none;
		}

		ul.big-screens {
			display: flex;
		}
	}
</style>
