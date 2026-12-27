<script lang="ts">
	import { toast } from "svelte-sonner";
	import { invalidateAll } from "$app/navigation";
	import { formatMoment } from "#lib/projects.ts";
	import { isDown, LEVELS, siteState, type Level } from "#lib/sites.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	type Site = (typeof data.sites)[number];

	const active = $derived(data.sites.filter((s) => s.active));
	const due = $derived(active.filter((s) => s.due));
	const levels = Object.keys(LEVELS) as Level[];
	// Every site's problems together, worst first
	const fixes = $derived(
		levels
			.map((level) => ({
				level,
				problems: active.flatMap((site) =>
					site.problems.filter((p) => p.level === level).map((problem) => ({ site, problem }))
				)
			}))
			.filter((group) => group.problems.length)
	);
	const checked = $derived(active.filter((s) => s.last));

	let running = $state(0);
	let unfinished = $state<string[]>([]);

	async function runAll() {
		const sites = active;
		unfinished = [];
		for (const [i, site] of sites.entries()) {
			running = i + 1;
			const reply = await fetch(`/sites/${site.id}/check`, { method: "POST" }).catch(() => null);
			if (!reply?.ok) unfinished.push(site.domain);
		}
		await invalidateAll();
		running = 0;
		if (!unfinished.length) toast.success("Security check finished");
	}

	const securityNote = (site: Site) =>
		!site.last
			? "No security check yet"
			: site.problems.length
				? `${site.problems.length} to fix`
				: site.unknown
					? "Some of it couldn't be checked"
					: "Nothing to fix";
</script>

<svelte:head><title>Sites | Pixel Mountain Admin</title></svelte:head>

<div class="top">
	<h1 class="h2">Sites</h1>
	<a class="btn" href="/sites/new">Add site</a>
</div>

{#if !data.sites.length}
	<p class="lede mute">
		No sites yet. Each one you add is checked every 15 minutes, and you're told if it goes down.
	</p>
{:else}
	<section class="panel" aria-labelledby="sites">
		<div class="panel-head">
			<h2 id="sites" class="panel-title">Websites</h2>
			<span class="mute">{data.sites.length}</span>
		</div>
		<ul>
			{#each data.sites as site (site.id)}
				<li>
					<a href="/sites/{site.id}">
						<span class="name">{site.domain}</span>
						<span class={isDown(site) ? "down" : "mute"}>{siteState(site)}</span>
						<span class="mute more">
							<span>{site.client?.name ?? "Yours"}</span>
							{#if site.active}<span>{securityNote(site)}</span>{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if active.length}
	<section class="panel" aria-labelledby="security">
		<div class="panel-head"><h2 id="security" class="panel-title">Security check</h2></div>
		<div class="panel-body">
			<p>
				{due.length
					? `${due.length === active.length ? (active.length === 1 ? "This site is" : "All of them are") : `${due.length} of ${active.length} ${due.length === 1 ? "is" : "are"}`} due for one. It takes about a minute, and changes nothing on the sites.`
					: `Every site has had one in the last 3 months. The oldest is from ${formatMoment(checked.map((s) => s.last!).toSorted()[0])}.`}
			</p>
			<button
				type="button"
				class={["btn", !due.length && "btn--line"]}
				disabled={!!running}
				onclick={runAll}
			>
				{running ? `Checking ${running} of ${active.length}…` : "Run all sites"}
			</button>
			<p role="alert" class="problem">
				{#if unfinished.length && !running}
					{unfinished.join(", ")} couldn't be checked. Please try again.
				{/if}
			</p>
		</div>
	</section>
{/if}

{#each fixes as { level, problems } (level)}
	<section class="panel" aria-labelledby={level}>
		<div class="panel-head">
			<h2 id={level} class="panel-title">{LEVELS[level]}</h2>
			<span class="mute">{problems.length}</span>
		</div>
		<ul>
			{#each problems as { site, problem } (site.id + problem.id)}
				<li class="fix">
					<span class="what">{problem.label}</span>
					<a class="mute" href="/sites/{site.id}#security">{site.domain}</a>
					<p class="mute">{problem.detail}</p>
				</li>
			{/each}
		</ul>
	</section>
{/each}

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
	}

	li > a:not(.mute),
	.more,
	.fix {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 20px;
	}

	.more,
	.fix p {
		width: 100%;
	}

	.name {
		font-size: 18px;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.down {
		font-weight: 600;
	}

	.what {
		font-weight: 500;
	}

	.fix a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.problem:empty {
		display: none;
	}

	.btn:disabled {
		opacity: 0.6;
	}

	@media (hover: hover) {
		a:hover .name,
		.fix a:hover {
			color: var(--link);
		}
	}
</style>
