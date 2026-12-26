<script lang="ts">
	import { untrack } from "svelte";
	import { isOutstanding, type Item } from "#lib/projects.ts";
	import ItemRow from "./ItemRow.svelte";

	let { title, items }: { title: string; items: Item[] } = $props();

	const outstanding = $derived(items.filter(isOutstanding).length);
	// Only decided once, so finishing the last item doesn't close the group on it
	const open = untrack(() => outstanding > 0);
</script>

<details class="panel" {open}>
	<summary class="panel-head">
		<h3 class="panel-title">{title}</h3>
		<span class="mute">{outstanding ? `${outstanding} outstanding` : "All done"}</span>
	</summary>
	<ul>
		{#each items as item (item.id)}<ItemRow {item} />{/each}
	</ul>
</details>

<style>
	/* A closed group is only its heading, so it needs no space under it */
	details:not([open]) {
		padding-bottom: 0;
	}

	/* The whole bar can be pressed */
	summary {
		margin-inline: calc(-1 * var(--inset));
		padding-inline: var(--inset);
		border-radius: 4px;
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	/* Points down while the group is open */
	h3::after {
		content: "";
		display: inline-block;
		width: 8px;
		height: 8px;
		margin: 0 0 3px 12px;
		border: solid var(--mute);
		border-width: 0 2px 2px 0;
		rotate: -45deg;
		transition: rotate 0.3s var(--ease-out);
	}

	[open] h3::after {
		margin-bottom: 5px;
		rotate: 45deg;
	}
</style>
