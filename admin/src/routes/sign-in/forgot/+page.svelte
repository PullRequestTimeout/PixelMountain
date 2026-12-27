<script lang="ts">
	import { enhance } from "$app/forms";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Reset your password | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Reset your password</h1>
{#if form?.sent}
	<p role="status">
		If that's your account, a link is on its way. Open it in this browser. You'll need your
		authenticator app too.
	</p>
{:else}
	{#if data.expired}<p role="status">
			That link didn't work or has run out. Ask for a new one.
		</p>{/if}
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
				defaultValue={form?.email ?? ""}
				required
			/>
		</div>
		<p class="problem" role="alert">{form?.problem ?? ""}</p>
		<button class="btn" disabled={busy}>{busy ? "Sending…" : "Email me a link"}</button>
	</form>
{/if}
<a class="lnk back" href="/sign-in">Back to sign-in</a>

<style>
	.back {
		justify-self: start;
	}
</style>
