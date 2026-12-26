<script lang="ts">
	import { PinInput, REGEXP_ONLY_DIGITS } from "bits-ui";
	import { onMount, tick } from "svelte";
	import { enhance } from "$app/forms";

	// The 6-digit code from an authenticator app. It's sent as soon as the last digit is in
	interface Props {
		action?: string;
		problem?: string;
		label: string;
		// Puts the cursor in it when the page opens
		focus?: boolean;
	}

	let { action, problem = "", label, focus = false }: Props = $props();
	let busy = $state(false);
	let code = $state("");
	let form: HTMLFormElement;
	let input = $state<HTMLInputElement | null>(null);

	onMount(() => {
		if (focus) input?.focus();
	});
</script>

<form
	bind:this={form}
	method="POST"
	{action}
	{@attach enhance(({ cancel }) => {
		if (busy) return cancel();
		busy = true;
		return async ({ result, update }) => {
			await update();
			busy = false;
			if (result.type !== "failure") return;
			// Ready for the next code
			code = "";
			await tick();
			input?.focus();
		};
	})}
>
	<div class="field">
		<label for="code">6-digit code</label>
		<!-- One real field under six drawn boxes, so pasting and autofill work as usual -->
		<PinInput.Root
			inputId="code"
			name="code"
			required
			maxlength={6}
			pattern={REGEXP_ONLY_DIGITS}
			pasteTransformer={(text) => text.replace(/\D/g, "")}
			onComplete={() => form.requestSubmit()}
			bind:value={code}
			bind:inputRef={input}
		>
			{#snippet children({ cells })}
				<div class="cells" aria-hidden="true">
					{#each cells as cell, i (i)}
						<PinInput.Cell {cell}>
							{#snippet child({ props })}
								<div {...props} class={["cell", cell.isActive && "active"]}>
									{cell.char ?? ""}
									{#if cell.hasFakeCaret}<span class="caret"></span>{/if}
								</div>
							{/snippet}
						</PinInput.Cell>
					{/each}
				</div>
			{/snippet}
		</PinInput.Root>
	</div>
	<p class="problem" role="alert">{problem}</p>
	<button class="btn" disabled={busy}>{busy ? "Checking…" : label}</button>
</form>

<style>
	.field {
		gap: 10px;
	}

	.cells {
		display: grid;
		/* A gap in the middle, as authenticator apps show codes */
		grid-template-columns: repeat(3, minmax(0, 1fr)) 4px repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	.cell {
		display: grid;
		place-items: center;
		height: 60px;
		font-size: 24px;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		transition: border-color 0.2s;
	}

	.cell:nth-child(4) {
		grid-column: 5;
	}

	.cell.active {
		border-color: var(--brand);
		box-shadow: 0 0 0 1px var(--brand);
	}

	.caret {
		width: 1px;
		height: 24px;
		background: var(--ink);
		animation: blink 1.1s steps(1) infinite;
	}

	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.caret {
			animation: none;
		}
	}
</style>
