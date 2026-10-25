<script lang="ts">
	import Navbar from "$lib/components/Navbar.svelte";
	import Footer from "$lib/components/Footer.svelte";
	import CallToAction from "$lib/components/CallToAction.svelte";
	import CookieBanner from "$lib/components/CookieBanner.svelte";
	import ContactPanel from "$lib/components/ContactPanel.svelte";
	import { onMount, type Snippet } from "svelte";
	import { beforeNavigate, afterNavigate, onNavigate } from "$app/navigation";
	import { page } from "$app/state";
	interface Props {
		children?: Snippet;
	}

	let { children }: Props = $props();

	// Fix smooth scrolling for internal links
	let root: any;
	onMount(() => {
		root = document.getElementsByTagName("html")[0];
		root?.classList.add("smoothscroll");
	});
	beforeNavigate(() => {
		root?.classList.remove("smoothscroll");
	});
	afterNavigate(() => {
		root?.classList.add("smoothscroll");
	});

	// Page transition: fade the old page out, then the new page's [data-rise] blocks cascade in
	onNavigate(async (navigation) => {
		if (!navigation.to || navigation.from?.url.pathname === navigation.to.url.pathname) return;
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		document.documentElement.classList.add("is-leaving");
		await new Promise((resolve) => setTimeout(resolve, 320));
		// Runs after the new page is in the DOM
		return () => document.documentElement.classList.remove("is-leaving");
	});
</script>

<Navbar />

{@render children?.()}
<!-- Home and error pages are full screen, with no CTA or footer -->
{#if page.url.pathname !== "/" && !page.error}
	<CallToAction />
	<Footer />
{/if}
<CookieBanner />
<ContactPanel />
