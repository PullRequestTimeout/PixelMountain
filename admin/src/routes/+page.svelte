<script lang="ts">
	import Logo from "#lib/components/Logo.svelte";
	import ThemeToggle from "#lib/components/ThemeToggle.svelte";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Pixel Mountain admin</title></svelte:head>

<!-- Stands in for the Today screen until clients and projects exist -->
<div class="page">
	<header>
		<Logo scale={0.55} />
		<ThemeToggle />
	</header>
	<main>
		<h1 class="page-title">Admin</h1>
		<p class="lede mute">Signed in as {data.email}</p>
		<form method="POST" action="/sign-out">
			<button class="btn">Sign out</button>
			<button class="btn btn--line" name="everywhere" value="yes">Sign out everywhere</button>
		</form>
	</main>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		padding: 20px var(--gutter) 40px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	main {
		display: grid;
		gap: 20px;
		margin-top: auto;
	}

	form {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}

	.lede {
		overflow-wrap: anywhere;
	}
</style>
