<script lang="ts">
	import { enhance } from "$app/forms";
	import CodeForm from "#lib/components/CodeForm.svelte";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
	// Kept here, because a wrong code replaces `form` and the QR code still needs to show
	let setup = $state<{ qr: string; secret: string }>();
	let busy = $state(false);
	const shown = $derived(setup ?? (form && "qr" in form ? form : undefined));
	const problem = $derived(form && "problem" in form ? form.problem : "");
</script>

<svelte:head><title>Set up two-factor | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Set up two-factor</h1>
{#if shown?.qr}
	<p>Scan this with your authenticator app, then enter the code it shows.</p>
	<img src={shown.qr} alt="QR code for your authenticator app" width="200" height="200" />
	<div>
		<p>
			Or enter this key by hand. Keep a copy in your password manager in case you lose your phone.
		</p>
		<code>{shown.secret}</code>
	</div>
	<CodeForm action="?/confirm" {problem} label="Finish" />
{:else}
	<p>You'll need an authenticator app, such as the one in your password manager.</p>
	<form
		method="POST"
		action="?/start"
		{@attach enhance(() => {
			busy = true;
			return async ({ result, update }) => {
				if (result.type === "success") setup = result.data as typeof setup;
				await update();
				busy = false;
			};
		})}
	>
		<p class="problem" role="alert">{problem}</p>
		<button class="btn" disabled={busy}>{busy ? "Starting…" : "Start"}</button>
	</form>
{/if}
<form method="POST" action="/sign-out"><button class="lnk">Use another account</button></form>

<style>
	/* Scanners need the white edge, in both themes */
	img {
		padding: 12px;
		background: #fff;
		border-radius: 4px;
	}

	code {
		display: block;
		margin-top: 12px;
		font-family: inherit;
		font-weight: 600;
		letter-spacing: 0.06em;
		overflow-wrap: anywhere;
	}
</style>
