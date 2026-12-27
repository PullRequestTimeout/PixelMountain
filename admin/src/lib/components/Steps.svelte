<script lang="ts">
	// Numbered steps across the top of a longer form
	interface Props {
		// Their names, or empty for just the numbers
		steps: string[];
		current: number;
		// The furthest one opened so far, which can be gone back to
		reached?: number;
		// Any step can be opened, for changing what's already saved
		free?: boolean;
		onpick: (step: number) => void;
	}

	let { steps, current, reached = current, free = false, onpick }: Props = $props();
	// More than this go on another row
	const ROW = 8;
	const isDone = (i: number) => !free && i !== current && i < reached;
</script>

<ol aria-label="Steps" style:--steps={Math.min(steps.length, ROW)}>
	{#each steps as label, i (i)}
		<li
			class={{
				done: isDone(i),
				current: i === current,
				ahead: !free && !isDone(i) && i > current
			}}
			aria-current={i === current ? "step" : undefined}
		>
			{#if i !== current && (free || i <= reached)}
				<button type="button" onclick={() => onpick(i)}>{@render mark(i, label)}</button>
			{:else}
				<div>{@render mark(i, label)}</div>
			{/if}
		</li>
	{/each}
</ol>

{#snippet mark(i: number, label: string)}
	<span class="number"><span class="visually-hidden">Step{" "}</span>{i + 1}</span>
	{#if label}<span class="name">{label}</span>{/if}
{/snippet}

<style>
	ol {
		display: grid;
		grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
		row-gap: 8px;
	}

	/* Lists in panels have lines and padding of their own */
	li {
		position: relative;
		padding: 0;
		border: 0;
		font-size: 14px;
		text-align: center;
	}

	/* The line from the step before. Dashed until it's been reached */
	li:not(:first-child)::before {
		content: "";
		position: absolute;
		top: 15px;
		right: calc(50% + 22px);
		width: calc(100% - 44px);
		border-top: 2px solid var(--line-strong);
	}

	li:nth-child(8n + 1)::before {
		display: none;
	}

	li.ahead::before {
		border-top-style: dashed;
	}

	li > * {
		display: grid;
		align-content: start;
		justify-items: center;
		gap: 6px;
		width: 100%;
		min-height: 44px;
		color: var(--mute);
	}

	.number {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		border: 1px solid var(--line-strong);
		border-radius: 50%;
		transition: background-color 0.3s;
	}

	.done .number {
		color: var(--ink);
		border-color: var(--brand);
		background: color-mix(in srgb, var(--brand) 24%, transparent);
	}

	.current .number {
		color: #fff;
		border-color: var(--brand);
		background: var(--brand);
	}

	.current .name {
		font-weight: 600;
		color: var(--ink);
	}

	@media (hover: hover) {
		button:hover {
			color: var(--ink);
		}

		button:hover .number {
			background: color-mix(in srgb, var(--brand) 36%, transparent);
		}
	}
</style>
