<script lang="ts">
	import Logo from "#lib/components/Logo.svelte";
	import { formatDay } from "#lib/projects.ts";
	import { describeLength, formatMonth } from "#lib/sites.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const report = $derived(data.content);
	const month = $derived(formatMonth(data.month));
</script>

<svelte:head><title>{report.domain} in {month} | Pixel Mountain</title></svelte:head>

{#snippet part(title: string, value: string, about: string)}
	<section>
		<h2>{title}</h2>
		<p class="value">{value}</p>
		<p class="mute">{about}</p>
	</section>
{/snippet}

<main>
	<Logo scale={0.5} />
	<h1 class="h2">{report.domain} in {month}</h1>
	{#if report.uptime !== null}
		{@render part(
			"Time online",
			`${report.uptime}%`,
			`It was checked every 15 minutes, ${report.checks.toLocaleString("en-CA")} times. ${
				report.outages.count
					? `It was down ${report.outages.count === 1 ? "once" : `${report.outages.count} times`}, for about ${describeLength(report.outages.ms)}${report.outages.count > 1 ? " in total" : ""}.`
					: report.uptime === 100
						? "It answered every time."
						: "When a check failed, it was back by the next one."
			}`
		)}
	{/if}
	{#if report.speed !== null}
		{@render part(
			"Speed on phones",
			`${report.speed} out of 100`,
			"From Google's PageSpeed test, which loads the home page the way an ordinary phone would."
		)}
	{/if}
	{#if report.secure_on}
		{@render part(
			"Security check",
			"Nothing serious found",
			`Done on ${formatDay(report.secure_on)}. It covered known problems in the site's code packages, its secure connection and settings, files that shouldn't be public, and the records that make your email harder to fake.`
		)}
		<p class="mute">
			This is a routine check. It isn't a penetration test, or a guarantee that nothing can go
			wrong.
		</p>
	{/if}
	<p>Questions? Just reply to Jacob's email.</p>
</main>

<style>
	main {
		display: grid;
		gap: 32px;
		max-width: 640px;
		margin-inline: auto;
		padding: 24px var(--gutter) 64px;
	}

	h1 {
		margin-top: clamp(32px, 9vh, 88px);
		overflow-wrap: anywhere;
	}

	section {
		padding-top: 24px;
		border-top: 1px solid var(--line);
	}

	h2 {
		font-size: 18px;
		font-weight: 500;
	}

	.value {
		margin: 4px 0 8px;
		font-size: clamp(32px, 6vw, 44px);
		letter-spacing: -0.03em;
		line-height: 1.1;
	}
</style>
