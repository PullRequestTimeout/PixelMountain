<script lang="ts">
	import Notifications from "#lib/components/Notifications.svelte";
	import ProjectList from "#lib/components/ProjectList.svelte";
	import {
		countWaiting,
		daysUntil,
		describeDays,
		describeDue,
		formatDay,
		isOverdue,
		tasksFor,
		type Task,
		type Waiting
	} from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	type Project = { items: Task[] };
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
	{#if data.reminders.length}
		<section class="panel" aria-labelledby="reminders">
			<div class="panel-head">
				<h2 id="reminders" class="panel-title">Are you still waiting?</h2>
				<span class="mute">{things(data.reminders.length)} to check</span>
			</div>
			<ul>
				{#each data.reminders as { id, action, unsubscribed, name, client, items } (id)}
					<li>
						<span class="task">
							<a href="/reminders/{id}">{name}, {client}</a>
							<span class="mute">Waiting for {items}</span>
						</span>
						<span class="mute">
							{action === "remind"
								? "Reminder ready to send"
								: unsubscribed
									? "No answer, and reminders are off"
									: "No answer after 2 reminders"}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if data.due.length}
		<section class="panel" aria-labelledby="due">
			<div class="panel-head">
				<h2 id="due" class="panel-title">Due this week</h2>
				<span class="mute">{things(data.due.length)}</span>
			</div>
			<ul>
				{#each data.due as { project, item } (item.id)}
					<li>
						<span class="task">
							<a href="/projects/{project.id}">{item.label}</a>
							<span class="mute">
								{project.client.name}, waiting on {item.waiting_on === "me" ? "me" : "them"}
							</span>
						</span>
						<span class={isOverdue(item.due_on ?? "", data.now) ? "overdue" : "mute"}>
							{describeDue(item.due_on ?? "", data.now)}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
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

<Notifications publicKey={data.pushKey} />

{#snippet group(
	id: Waiting,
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
			<ProjectList {projects} {note} now={data.now} tasks={(p) => tasksFor(p.items, id)} />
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

	section:has(~ .groups) {
		margin-bottom: -24px;
	}

	.groups ~ :global(section) {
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

	.task {
		display: grid;
	}

	.overdue {
		font-weight: 600;
	}

	@media (hover: hover) {
		li a:hover {
			color: var(--link);
		}
	}

	@media (min-width: 720px) {
		section:has(~ .groups) {
			margin-bottom: -40px;
		}

		.groups ~ :global(section) {
			margin-top: -40px;
		}
	}

	@media (min-width: 900px) {
		.groups {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
