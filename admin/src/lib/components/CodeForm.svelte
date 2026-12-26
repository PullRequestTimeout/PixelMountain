<script lang="ts">
	import { enhance } from "$app/forms";

	// The 6-digit code from an authenticator app
	interface Props {
		action?: string;
		problem?: string;
		label: string;
	}

	let { action, problem = "", label }: Props = $props();
	let busy = $state(false);
</script>

<form
	method="POST"
	{action}
	{@attach enhance(() => {
		busy = true;
		return async ({ update }) => {
			await update();
			busy = false;
		};
	})}
>
	<div class="field">
		<label for="code">6-digit code</label>
		<input
			id="code"
			name="code"
			inputmode="numeric"
			autocomplete="one-time-code"
			maxlength="7"
			required
		/>
	</div>
	<p class="problem" role="alert">{problem}</p>
	<button class="btn" disabled={busy}>{busy ? "Checking…" : label}</button>
</form>

<style>
	input {
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.2em;
	}
</style>
