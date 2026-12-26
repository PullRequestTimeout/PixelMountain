<script lang="ts">
	import { describeDue, isOverdue, type Task } from "#lib/projects.ts";

	// What's outstanding on a project, most urgent first
	let { tasks, now }: { tasks: Task[]; now: Date } = $props();

	const FIRST = 4;
	const shown = $derived(tasks.slice(0, FIRST));
	const more = $derived(tasks.length - shown.length);
</script>

<ul>
	{#each shown as task (task.id)}
		<li>
			<span>{task.label}</span>
			{#if task.due_on}
				<span class={isOverdue(task.due_on, now) ? "overdue" : "mute"}>
					{describeDue(task.due_on, now)}
				</span>
			{/if}
		</li>
	{/each}
	{#if more > 0}<li class="mute">and {more} more</li>{/if}
</ul>

<style>
	ul {
		margin-top: 8px;
	}

	/* The panel's own rows have lines between them */
	ul li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 20px;
		padding: 3px 0;
		border: 0;
		font-size: 16px;
	}

	.overdue {
		font-weight: 600;
	}
</style>
