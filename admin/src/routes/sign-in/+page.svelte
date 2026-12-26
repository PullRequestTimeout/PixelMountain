<script lang="ts">
	import { enhance } from "$app/forms";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Sign in | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Sign in</h1>
<form
	method="POST"
	{@attach enhance(() => {
		busy = true;
		return async ({ update }) => {
			await update({ reset: false });
			busy = false;
		};
	})}
>
	<div class="field">
		<label for="email">Email</label>
		<input
			id="email"
			name="email"
			type="email"
			autocomplete="username"
			value={form?.email ?? ""}
			required
		/>
	</div>
	<div class="field">
		<label for="password">Password</label>
		<input id="password" name="password" type="password" autocomplete="current-password" required />
	</div>
	<p class="problem" role="alert">{form?.problem ?? ""}</p>
	<button class="btn" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
</form>
