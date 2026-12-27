<script lang="ts">
	import { tick, type Snippet } from "svelte";
	import ActionForm from "./ActionForm.svelte";
	import Steps from "./Steps.svelte";

	// A longer form, a few fields at a time. It's sent once, at the end. Keep each step to 3 fields
	interface Props {
		steps: { label: string; fields: Snippet }[];
		action?: string;
		button: string;
		done: string;
	}

	let { steps, action, button, done }: Props = $props();
	let step = $state(0);
	let reached = $state(0);
	let box: HTMLDivElement;

	async function show(to: number) {
		step = to;
		reached = Math.max(reached, to);
		await tick();
		box.children[to].querySelector<HTMLElement>("input, select, textarea")?.focus();
	}

	const wrongIn = (i: number) =>
		box.children[i].querySelector<HTMLInputElement>(":is(input, select, textarea):invalid");

	// Moves on a step. True at the end, when it's all ready to send
	function ready() {
		const last = step === steps.length - 1;
		for (const i of last ? steps.keys() : [step]) {
			const wrong = wrongIn(i);
			if (!wrong) continue;
			show(i).then(() => wrong.reportValidity());
			return false;
		}
		if (!last) show(step + 1);
		return last;
	}
</script>

<div class="panel">
	<div class="steps">
		<Steps steps={steps.map((s) => s.label)} current={step} {reached} onpick={show} />
	</div>
	<ActionForm {action} {button} {done} {ready}>
		<div bind:this={box}>
			{#each steps as { label, fields }, i (label)}
				<div class="fields" role="group" aria-label={label} hidden={i !== step}>
					{@render fields()}
				</div>
			{/each}
		</div>
		{#snippet buttons(busy)}
			<div class="pair">
				{#if step > 0}
					<button
						type="button"
						class="btn btn--line"
						disabled={busy}
						onclick={() => show(step - 1)}
					>
						Previous
					</button>
				{/if}
				<button class="btn" disabled={busy}>
					{busy ? "Saving…" : step === steps.length - 1 ? button : "Next"}
				</button>
			</div>
		{/snippet}
	</ActionForm>
</div>

<style>
	.panel {
		width: 100%;
		max-width: 640px;
		padding-bottom: var(--inset);
	}

	.steps {
		margin-inline: calc(-1 * var(--inset));
		padding: 24px 8px 20px;
		margin-bottom: 24px;
		border-bottom: 1px solid var(--line);
	}

	.fields {
		display: grid;
		gap: 20px;
	}

	.fields[hidden] {
		display: none;
	}
</style>
