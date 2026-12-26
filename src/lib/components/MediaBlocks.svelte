<script lang="ts">
	import MediaFrame from "$lib/components/MediaFrame.svelte";
	import { reveal } from "$lib/actions/reveal";
	import type { Media, MediaBlock } from "$lib/content/types";

	interface Props {
		blocks: MediaBlock[];
		// Called with a media item when it's clicked, e.g. to open a lightbox
		onopen?: (media: Media) => void;
		// Narrower columns, like the Photos flow column
		compact?: boolean;
	}

	let { blocks, onopen, compact = false }: Props = $props();

	const open = (media: Media) => (onopen ? () => onopen(media) : undefined);
</script>

<div class="blocks" class:compact>
	{#each blocks as block}
		{#if block.layout === "full"}
			<MediaFrame media={block.item} ratio="16 / 9" onopen={open(block.item)} />
		{:else if block.layout === "row"}
			<!-- Uncropped, and all the same height: each photo's width follows its shape -->
			<div class="row">
				{#each block.items as item}
					<div style:flex-grow={item.width / item.height}>
						<MediaFrame
							media={item}
							ratio="{item.width} / {item.height}"
							sizes="(max-width: 860px) 60vw, 35vw"
							onopen={open(item)}
						/>
					</div>
				{/each}
			</div>
		{:else if block.layout === "pair"}
			<div class="pair" style:--offset="{block.offsetSecond ?? 0}px">
				<MediaFrame
					media={block.items[0]}
					ratio="4 / 5"
					sizes="(max-width: 860px) 100vw, 40vw"
					onopen={open(block.items[0])}
				/>
				<MediaFrame
					media={block.items[1]}
					ratio="3 / 2"
					sizes="(max-width: 860px) 100vw, 40vw"
					onopen={open(block.items[1])}
				/>
			</div>
		{:else if block.layout === "offset-end" || block.layout === "offset-start"}
			<div class="offset" class:offset--start={block.layout === "offset-start"}>
				<MediaFrame
					media={block.item}
					ratio="4 / 5"
					sizes="(max-width: 860px) 100vw, 45vw"
					onopen={open(block.item)}
				/>
			</div>
		{:else if block.layout === "note"}
			<div class="note rv" use:reveal>
				<h2>{block.heading}</h2>
				<div>
					{#if block.body}<p>{block.body}</p>{/if}
					{#if block.list}
						<ul>
							{#each block.list as item}
								<li>{item}</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		{/if}
	{/each}
</div>

<style>
	.blocks {
		display: flex;
		flex-direction: column;
		gap: clamp(64px, 9vw, 128px);
	}

	.blocks.compact {
		gap: clamp(20px, 2.4vw, 32px);
	}

	.row {
		display: flex;
		align-items: flex-start;
		gap: clamp(10px, 1.6vw, 24px);
	}

	.row > div {
		flex-basis: 0;
		min-width: 0;
	}

	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 32px;
		align-items: start;
	}

	.pair > :global(:nth-child(2)) {
		margin-top: var(--offset);
	}

	.offset {
		width: 62%;
		margin-left: auto;
	}

	.offset--start {
		margin-left: 0;
	}

	.note {
		display: grid;
		grid-template-columns: 300px 1fr;
		gap: 32px;
		padding-top: 24px;
		border-top: 1px solid var(--line);
	}

	.compact .note {
		grid-template-columns: 1fr;
		gap: 16px;
	}

	.note h2 {
		font-size: clamp(22px, 2vw, 28px);
	}

	.note p,
	.note li {
		font-size: 19px;
		line-height: 1.5;
		color: var(--ink-2);
	}

	.note p {
		max-width: 60ch;
	}

	.note ul {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px 32px;
		list-style: none;
	}

	.note li {
		display: flex;
		gap: 14px;
	}

	.note li::before {
		content: "";
		flex: none;
		width: 7px;
		height: 7px;
		margin-top: 11px;
		border-radius: 2px;
		background: var(--accent);
	}

	@media (max-width: 860px) {
		.pair,
		.note,
		.note ul {
			grid-template-columns: 1fr;
		}

		.pair > :global(:nth-child(2)) {
			margin-top: 0;
		}

		.offset {
			width: 100%;
		}
	}
</style>
