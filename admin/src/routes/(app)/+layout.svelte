<script lang="ts">
	import type { Snippet } from "svelte";
	import { afterNavigate } from "$app/navigation";
	import { page } from "$app/state";
	import Logo from "#lib/components/Logo.svelte";
	import NotificationBell from "#lib/components/NotificationBell.svelte";
	import ThemeToggle from "#lib/components/ThemeToggle.svelte";
	import { Toaster } from "#lib/components/ui/sonner/index.ts";
	import type { LayoutProps } from "./$types";

	let { data, children }: LayoutProps & { children?: Snippet } = $props();

	let account: HTMLElement;
	afterNavigate(() => account.hidePopover());

	const links = [
		{ href: "/", label: "Today", here: (path: string) => path === "/" },
		// Projects are reached through their client
		{
			href: "/clients",
			label: "Clients",
			here: (path: string) => /^\/(clients|projects)/.test(path)
		}
	];
</script>

<!-- Only here, so clients aren't offered the admin as an app. iPhones need it for notifications -->
<svelte:head>
	<link rel="manifest" href="/admin.webmanifest" />
	<meta name="apple-mobile-web-app-title" content="PM Admin" />
</svelte:head>

<div class="page">
	<header>
		<a href="/" aria-label="Pixel Mountain admin, today"><Logo scale={0.55} /></a>
		<nav aria-label="Main">
			{#each links as { href, label, here } (href)}
				<a
					{href}
					aria-current={page.url.pathname === href
						? "page"
						: here(page.url.pathname)
							? "true"
							: undefined}
				>
					{label}
				</a>
			{/each}
		</nav>
		<div class="tools">
			<button class="lnk" popovertarget="account">Account</button>
			<NotificationBell notifications={data.notifications} />
			<ThemeToggle />
		</div>
	</header>
	<div id="account" popover bind:this={account}>
		<p class="mute">Signed in as {data.email}</p>
		<ul>
			<li><a class="lnk" href="/vault">Vault</a></li>
			<li><a class="lnk" href="/account">Sign-ins and password</a></li>
		</ul>
		<form method="POST" action="/sign-out">
			<button class="btn">Sign out</button>
			<button class="btn btn--line" name="everywhere" value="yes">Sign out everywhere</button>
		</form>
	</div>
	<main>{@render children?.()}</main>
</div>
<Toaster position="top-center" visibleToasts={1} />

<style>
	.page {
		--bar: 64px;
		padding: 20px var(--gutter) calc(var(--bar) + 40px + env(safe-area-inset-bottom));
	}

	header,
	.tools {
		display: flex;
		align-items: center;
		gap: 20px;
	}

	.tools {
		margin-left: auto;
	}

	.tools .lnk {
		border: 0;
	}

	/* Along the bottom on phones, within reach of a thumb */
	nav {
		position: fixed;
		inset: auto 0 0;
		z-index: 10;
		display: flex;
		padding-bottom: env(safe-area-inset-bottom);
		background: var(--bg);
		border-top: 1px solid var(--line);
	}

	nav a {
		flex: 1;
		display: grid;
		place-items: center;
		height: var(--bar);
		font-weight: 500;
		color: var(--mute);
	}

	nav a[aria-current] {
		color: var(--ink);
		box-shadow: inset 0 2px 0 var(--brand);
	}

	#account {
		inset: 76px var(--gutter) auto auto;
		width: min(320px, calc(100vw - 2 * var(--gutter)));
		padding: 20px;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		overflow-wrap: anywhere;
	}

	#account ul {
		margin-top: 8px;
	}

	#account form {
		display: grid;
		gap: 12px;
		margin-top: 16px;
	}

	main {
		display: grid;
		gap: 48px;
		margin-top: 48px;
	}

	/* A grid item won't shrink below its content otherwise */
	main > :global(*) {
		min-width: 0;
	}

	/* Only the mark, to leave room for the bell */
	@media (max-width: 479px) {
		header a :global(.wordmark) {
			display: none;
		}
	}

	@media (min-width: 720px) {
		.page {
			padding-bottom: 80px;
		}

		nav {
			position: static;
			gap: 28px;
			margin-left: 28px;
			padding: 0;
			background: none;
			border: 0;
		}

		nav a {
			height: 44px;
		}

		nav a[aria-current] {
			box-shadow: inset 0 -2px 0 var(--brand);
		}

		main {
			gap: 64px;
			margin-top: 72px;
		}
	}
</style>
