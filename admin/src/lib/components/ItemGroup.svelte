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
