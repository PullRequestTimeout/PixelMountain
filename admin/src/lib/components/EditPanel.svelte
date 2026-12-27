<script lang="ts">
	import { tick, type Snippet } from "svelte";
	import ActionForm from "./ActionForm.svelte";

	// Shows what's saved as plain text, and the form only while it's being changed
	interface Props {
		action: string;
		// On the button that opens the form
		label: string;
		view: Snippet;
		fields: Snippet;
	}

	let { action, label, view, fields }: Props = $props();
	let editing = $state(false);
	let panel: HTMLDivElement;

	// Focus follows, because the button that had it is gone
	async function toggle(open: boolean) {
		editing = open;
		await tick();
		panel
			.querySelector<HTMLElement>(open ? ":is(input, select, textarea):not([hidden] *)" : "button")
			?.focus();
	}
</script>

<div bind:this={panel}>
	{#if editing}
		<ActionForm {action} button="Save" onsaved={() => toggle(false)}>
			{@render fields()}
			{#snippet extra()}
				<button type="button" class="lnk" onclick={() => toggle(false)}>Cancel</button>
			{/snippet}
		</ActionForm>
	{:else}
		{@render view()}
		<button type="button" class="lnk" onclick={() => toggle(true)}>{label}</button>
	{/if}
</div>

<style>
	div {
		display: grid;
		gap: 16px;
		min-width: 0;
	}

	div > .lnk {
		justify-self: start;
	}
</style>
