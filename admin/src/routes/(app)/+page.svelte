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

<h1 class="h2">Today</h1>

{#if !data.me.length && !data.client.length && !data.messages.length && !data.leads.length && !data.sites.length}
	<div class="empty">
		<p class="lede">Nothing needs doing right now.</p>
		<a class="btn" href="/clients/new">Add client</a>
	</div>
{:else}
	{#if data.sites.length}
		<section class="panel" aria-labelledby="sites">
			<div class="panel-head"><h2 id="sites" class="panel-title">Websites</h2></div>
			<ul>
				{#each data.sites as { href, title, note, now } (href)}
					<li><a {href}>{title}</a><span class={now ? "overdue" : "mute"}>{note}</span></li>
				{/each}
			</ul>
		</section>
	{/if}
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
	{#if data.messages.length}
		<section class="panel" aria-labelledby="messages">
			<div class="panel-head">
				<h2 id="messages" class="panel-title">Ready to send</h2>
				<span class="mute">
					{data.messages.length}
					{data.messages.length === 1 ? "email" : "emails"} to check
				</span>
			</div>
			<ul>
				{#each data.messages as { id, title, subject } (id)}
					<li>
						<a href="/messages/{id}">{title}</a>
						<span class="mute">{subject}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if data.leads.length}
		<section class="panel" aria-labelledby="leads">
			<div class="panel-head">
				<h2 id="leads" class="panel-title">Leads to answer</h2>
				<span class="mute">{data.leads.length}</span>
			</div>
			<ul>
				{#each data.leads as { id, title, note } (id)}
					<li><a href="/leads/{id}">{title}</a><span class="mute">{note}</span></li>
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
	<div class="columns">
		{@render group("me", "Waiting on me", data.me, forMe)}
		{@render group("client", "Waiting on clients", data.client, forClient)}
	</div>
	{#if data.launches.length}
		<section class="panel" aria-labelledby="launches">
			<div class="panel-head">
				<h2 id="launches" class="panel-title">Launch dates</h2>
			</div>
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
		</section>
	{/if}
{/if}

<Notifications publicKey={data.pushKey} prompt />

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
</style>
