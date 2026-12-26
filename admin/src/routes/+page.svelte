<script lang="ts">
	import Logo from "#lib/components/Logo.svelte";
	import ThemeToggle from "#lib/components/ThemeToggle.svelte";
</script>

<svelte:head><title>Pixel Mountain admin</title></svelte:head>

<!-- Stands in for the sign-in page until the Supabase project exists -->
<div class="page">
	<header>
		<Logo scale={0.55} />
		<ThemeToggle />
	</header>
	<main>
		<h1 class="page-title">Admin</h1>
		<p class="lede mute">Sign-in isn't set up yet.</p>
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
</style>
