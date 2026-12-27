<script lang="ts">
	import { enhance } from "$app/forms";
	import Icon from "#lib/components/Icon.svelte";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
	let busy = $state(false);
	let shown = $state(false);
</script>

<svelte:head><title>Sign in | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Sign in</h1>
<form
	method="POST"
	{@attach enhance(() => {
		busy = true;
		shown = false;
		return async ({ update }) => {
			await update({ reset: false });
			busy = false;
		};
	})}
>
	<div class="field">
		<!-- Not `value`, which empties it whenever anything else on the page changes -->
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
	<div class="field">
		<label for="password">Password</label>
		<div class="password">
			<input
				id="password"
				name="password"
				type={shown ? "text" : "password"}
				autocomplete="current-password"
				autocapitalize="none"
				spellcheck="false"
				required
			/>
			<button
				type="button"
				aria-label="Show password"
				aria-pressed={shown}
				title={shown ? "Hide password" : "Show password"}
				onclick={() => (shown = !shown)}
			>
				<Icon name={shown ? "hidden" : "visible"} size="22" />
			</button>
		</div>
	</div>
	<p class="problem" role="alert">{form?.problem ?? ""}</p>
	<button class="btn" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
</form>
<a class="lnk forgot" href="/sign-in/forgot">Forgot your password?</a>

<style>
	.forgot {
		justify-self: start;
	}

	.password {
		position: relative;
	}

	.password input {
		width: 100%;
		padding-right: 48px;
	}

	/* The browser's own version, in Edge */
	.password input::-ms-reveal {
		display: none;
	}

	.password button {
		position: absolute;
		right: 0;
		bottom: 0;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		color: var(--mute);
		cursor: pointer;
		transition: color 0.2s;
	}

	.password button:hover {
		color: var(--ink);
	}
</style>
