<script lang="ts">
	import type { Snippet } from "svelte";
	import { toast } from "svelte-sonner";
	import { enhance } from "$app/forms";
	import { beforeNavigate } from "$app/navigation";

	// A form that saves in place. It keeps its own problem, so several can share a page
	interface Props {
		action?: string;
		button: string;
		// Announced once it's saved
		done?: string;
		// Empties it afterwards, for adding things
		reset?: boolean;
		line?: boolean;
		children?: Snippet;
		// Beside the button
		extra?: Snippet;
		onsaved?: () => void;
	}

	let {
		action,
		button,
		done = "Saved",
		reset = false,
		line = false,
		children,
		extra,
		onsaved
	}: Props = $props();

	let busy = $state(false);
	let problem = $state("");
	let changed = false;

	beforeNavigate(({ type, cancel }) => {
		// On "leave" the browser asks for itself
		if (changed && (type === "leave" || !confirm("Leave without saving your changes?"))) cancel();
	});
</script>

<form
	method="POST"
	{action}
	oninput={() => (changed = true)}
	{@attach enhance(() => {
		busy = true;
		problem = "";
		// Anything typed while this one saves still counts as a change
		changed = false;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === "failure" || result.type === "error") {
				// Stays on the page, so nothing they typed is lost
				changed = true;
				problem = String(
					(result.type === "failure" && result.data?.problem) ||
						"That didn't save. Please try again."
				);
				return;
			}
			await update({ reset });
			toast.success(done);
			onsaved?.();
		};
	})}
>
	{@render children?.()}
	<p class="problem" role="alert">{problem}</p>
	<div class="actions">
		<button class={["btn", line && "btn--line"]} disabled={busy}>
			{busy ? "Saving…" : button}
		</button>
		{@render extra?.()}
	</div>
</form>

<style>
	form {
		display: grid;
		gap: 20px;
	}

	.problem:empty {
		display: none;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
	}

	.btn:disabled {
		opacity: 0.6;
	}
</style>
