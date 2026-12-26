<script lang="ts">
	import ProjectList from "#lib/components/ProjectList.svelte";
	import { countWaiting, daysUntil, describeDays, formatDay, type Item } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	type Project = { items: Pick<Item, "status" | "waiting_on">[] };
	const things = (count: number) => `${count} ${count === 1 ? "thing" : "things"}`;
	const forMe = (project: Project) => {
		const count = countWaiting(project, "me");
		return count
			? `${things(count)} for you to do`
			: "Nothing outstanding, ready for the next step";
	};
	const days = (project: { launch_on: string | null }) =>
		daysUntil(project.launch_on ?? "", data.now);
	const forClient = (project: Project) => `${things(countWaiting(project, "client"))} to come`;
</script>

<svelte:head><title>Today | Pixel Mountain Admin</title></svelte:head>

<h1 class="page-title">Today</h1>

{#if !data.me.length && !data.client.length}
	<div class="empty">
		<p class="lede">Nothing needs doing right now.</p>
		<a class="btn" href="/clients/new">Add client</a>
	</div>
{:else}
	<div class="groups">
		{@render group("me", "Waiting on me", data.me, forMe)}
		{@render group("client", "Waiting on clients", data.client, forClient)}
	</div>
	<section class="panel" aria-labelledby="launches">
		<div class="panel-head">
			<h2 id="launches" class="panel-title">Launch dates</h2>
		</div>
		{#if data.launches.length}
			<ul>
				{#each data.launches as project (project.id)}
					<li>
						<a href="/projects/{project.id}">{project.client.name}, {project.name}</a>
						<span class="mute">
							{formatDay(project.launch_on ?? "")}
							({days(project) < 0 ? "overdue, " : ""}{describeDays(days(project)).toLowerCase()})
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="panel-empty mute">No launch dates set.</p>
		{/if}
	</section>
{/if}

{#snippet group(
	id: string,
	title: string,
	projects: typeof data.me,
	note: (project: Project) => string
)}
	<section class="panel" aria-labelledby={id}>
		<div class="panel-head">
			<h2 {id} class="panel-title">{title}</h2>
			<span class="mute">{projects.length} {projects.length === 1 ? "project" : "projects"}</span>
		</div>
		{#if projects.length}
			<ProjectList {projects} {note} now={data.now} />
		{:else}
			<p class="panel-empty mute">Nothing right now.</p>
		{/if}
	</section>
{/snippet}

<style>
	/* Closer than the page's usual spacing, because the panels already separate them */
	.groups {
		display: grid;
		align-items: start;
		gap: 24px;
	}

	.groups + section {
		margin-top: -24px;
	}

	.empty {
		display: grid;
		gap: 20px;
		justify-items: start;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 24px;
	}

	li a {
		font-weight: 500;
	}

	@media (hover: hover) {
		li a:hover {
			color: var(--link);
		}
	}

	@media (min-width: 720px) {
		.groups + section {
			margin-top: -40px;
		}
	}

	@media (min-width: 900px) {
		.groups {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
