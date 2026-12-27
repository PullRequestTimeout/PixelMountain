<script lang="ts">
	import TaskList from "./TaskList.svelte";
	import {
		describeDays,
		daysUntil,
		formatDay,
		isActive,
		isLaunched,
		STAGES,
		type Stage,
		type Task
	} from "#lib/projects.ts";

	// Projects as links, each with its stage and a line about what's outstanding
	type Project = {
		id: string;
		name: string;
		stage: Stage;
		launch_on: string | null;
		client?: { name: string };
	};
	interface Props<T extends Project> {
		projects: T[];
		note: (project: T) => string;
		now: Date;
		// Listed under each one
		tasks?: (project: T) => Task[];
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let { projects, note, now, tasks }: Props<any> = $props();

	function when(project: Project) {
		const stage = STAGES[project.stage];
		if (!project.launch_on) return stage;
		const day = formatDay(project.launch_on);
		if (isLaunched(project)) return `${stage}, launched ${day}`;
		if (!isActive(project)) return `${stage}, launch date ${day}`;
		return `${stage}, launches ${day} (${describeDays(daysUntil(project.launch_on, now)).toLowerCase()})`;
	}
</script>

<ul>
	{#each projects as project (project.id)}
		<li>
			<a href="/projects/{project.id}">
				<span class="name">{project.client?.name ?? project.name}</span>
				<span>{note(project)}</span>
				<span class="mute">{project.client ? `${project.name}: ` : ""}{when(project)}</span>
			</a>
			{#if tasks?.(project).length}<TaskList tasks={tasks(project)} {now} />{/if}
		</li>
	{/each}
</ul>

<style>
	a {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 20px;
	}

	a .mute {
		width: 100%;
	}

	.name {
		font-size: 18px;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	@media (hover: hover) {
		a:hover .name {
			color: var(--link);
		}
	}
</style>
