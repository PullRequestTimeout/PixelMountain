<script lang="ts">
	import { onMount, tick } from "svelte";
	import { invalidateAll } from "$app/navigation";
	import CodeForm from "#lib/components/CodeForm.svelte";
	import ConfirmDelete from "#lib/components/ConfirmDelete.svelte";
	import CopyButton from "#lib/components/CopyButton.svelte";
	import VaultSetup from "#lib/components/VaultSetup.svelte";
	import { changePassword, textLink } from "#lib/forms/messages.ts";
	import { formatMoment } from "#lib/projects.ts";
	import { isRecoveryKey, openCredential, unlockVault, type Credential } from "#lib/vault.ts";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();

	const LOCK_AFTER = 5 * 60 * 1000;

	// Only ever in this page's memory, and dropped when it locks
	let identity = $state.raw<string | null>(null);
	let open = $state.raw<{ id: string; login: Credential } | null>(null);
	// The one waiting for the passphrase
	let asking = $state.raw<{ id: string; sealed: string; wrappedIdentity: string } | null>(null);
	let passphrase = $state("");
	let busy = $state("");
	let problem = $state("");
	let timer: ReturnType<typeof setTimeout>;
	let deadline = 0;
	// Work that was under way when it locked mustn't open it again
	let turn = 0;

	function lock() {
		turn++;
		clearTimeout(timer);
		identity = open = asking = null;
		passphrase = problem = busy = "";
	}

	onMount(() => {
		window.addEventListener("pagehide", lock);
		// Phones stop timers in the background, so it's checked again on coming back
		const check = () => {
			if (identity && Date.now() >= deadline) lock();
		};
		document.addEventListener("visibilitychange", check);
		return () => {
			document.removeEventListener("visibilitychange", check);
			window.removeEventListener("pagehide", lock);
			lock();
		};
	});

	async function start(id: string) {
		const mine = ++turn;
		busy = id;
		problem = "";
		open = asking = null;
		const response = await fetch("/api/vault", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ do: "open", id })
		}).catch(() => null);
		const sent = response?.ok ? await response.json() : null;
		if (mine !== turn) return;
		busy = "";
		if (response?.status === 403) {
			// Shows the code field again
			lock();
			return invalidateAll();
		}
		asking = { id, sealed: "", wrappedIdentity: "", ...sent };
		if (!sent) {
			problem =
				response?.status === 404
					? "This isn't here any more. Reload the page."
					: "Couldn't fetch it. Please try again.";
			return;
		}
		if (identity) return show();
		await tick();
		document.getElementById("passphrase")?.focus();
	}

	async function unlock(event: SubmitEvent) {
		event.preventDefault();
		if (!asking || busy) return;
		const mine = turn;
		busy = asking.id;
		problem = "";
		const given = passphrase.trim();
		try {
			const opened = isRecoveryKey(given)
				? given.toUpperCase()
				: await unlockVault(asking.wrappedIdentity, given);
			if (mine !== turn) return;
			identity = opened;
			passphrase = "";
			clearTimeout(timer);
			timer = setTimeout(lock, LOCK_AFTER);
			deadline = Date.now() + LOCK_AFTER;
			await show();
		} catch {
			if (mine !== turn) return;
			problem = "That isn't the right passphrase.";
			busy = "";
		}
	}

	async function show() {
		const mine = turn;
		const { id, sealed } = asking!;
		try {
			const login = await openCredential(identity!, sealed);
			if (mine !== turn) return;
			open = { id, login };
			asking = null;
		} catch {
			if (mine !== turn) return;
			// A recovery key from another vault gets this far
			identity = null;
			problem = "That key doesn't open this login.";
		}
		busy = "";
	}

	const rows = (login: Credential) =>
		[
			["Username", login.username],
			["Password", login.password],
			["Note", login.note]
		].filter((row): row is [string, string] => !!row[1]);
</script>

<svelte:head><title>Vault | Pixel Mountain Admin</title></svelte:head>

<div class="top">
	<h1 class="h2">Vault</h1>
	{#if identity}<button type="button" class="btn btn--line" onclick={lock}>Lock now</button>{/if}
</div>

{#if !data.confirmed}
	<div class="code">
		<p>Enter a new code from your authenticator app to open the vault.</p>
		<CodeForm action="?/code" problem={form?.problem} label="Continue" focus />
	</div>
{:else if !data.ready}
	<VaultSetup />
{:else}
	{#if !data.collecting}
		<p>
			Clients can't be asked for logins yet. This stays off until someone independent has reviewed
			the vault.
		</p>
	{/if}
	{#if form?.deleted}
		<div class="after" role="status">
			<p>Deleted. Now ask {form.deleted.name} to change the password.</p>
			{#if form.deleted.phone}
				<a
					class="btn btn--line"
					href={textLink(form.deleted.phone, { body: changePassword(form.deleted.name) })}
				>
					Text it
				</a>
			{/if}
			<CopyButton text={changePassword(form.deleted.name)} what="message" />
		</div>
	{/if}
	<section class="panel" aria-labelledby="logins">
		<div class="panel-head">
			<h2 id="logins" class="panel-title">Logins</h2>
			<span class="mute">{data.logins.length}</span>
		</div>
		<ul>
			{#each data.logins as { id, label, project, request, created_at, expires_at } (id)}
				<li>
					<h3>{label}</h3>
					<p class="mute">
						<a href="/projects/{project.id}">{project.client.name}, {project.name}</a>
					</p>
					<p class="mute">
						Sent {request?.contact ? `by ${request.contact.name}, ` : ""}{formatMoment(created_at)}.
						Deleted by itself on
						{formatMoment(expires_at)}.
					</p>
					{#if open?.id === id}
						<dl>
							{#each rows(open.login) as [name, value] (name)}
								<div>
									<dt class="mute">{name}</dt>
									<dd>
										<span>{value}</span>
										<CopyButton text={value} what={name.toLowerCase()} />
									</dd>
								</div>
							{/each}
						</dl>
						<p class="mute">Locks again after 5 minutes.</p>
					{:else if asking?.id === id && asking.sealed && !identity}
						<form onsubmit={unlock}>
							<div class="field">
								<label for="passphrase">Vault passphrase, or the recovery key</label>
								<input
									id="passphrase"
									type="password"
									bind:value={passphrase}
									autocomplete="off"
									autocapitalize="none"
									spellcheck="false"
									required
								/>
							</div>
							<button class="btn" disabled={!!busy}>{busy ? "Unlocking…" : "Unlock"}</button>
						</form>
					{/if}
					<p role="alert">{asking?.id === id ? problem : ""}</p>
					<div class="actions">
						{#if open?.id !== id && !(asking?.id === id && asking.sealed && !identity)}
							<button
								type="button"
								class="btn btn--line"
								disabled={busy === id}
								onclick={() => start(id)}
							>
								{busy === id ? "Opening…" : "Open"}<span class="visually-hidden">{" "}{label}</span>
							</button>
						{/if}
						<ConfirmDelete
							action="?/remove"
							title="Delete this login?"
							description="Do this once you have your own access. It can't be undone."
							button="Delete it"
							done="Deleted"
							name="login"
							value={id}
							label="I'm done with it"
							about="({label})"
						/>
					</div>
				</li>
			{:else}
				<li class="mute">Nothing in the vault.</li>
			{/each}
		</ul>
	</section>
	<div>
		<ConfirmDelete
			action="?/startOver"
			title="Delete the vault?"
			description="This deletes every login in it, and its key. Clients would have to send them again. Only do this if you've lost the passphrase and the recovery key, or someone else may have them."
			button="Delete the vault"
			done="Vault deleted"
			label="Delete the vault"
		/>
	</div>
{/if}

<style>
	.top,
	.actions,
	.after {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
	}

	.top {
		justify-content: space-between;
	}

	.code {
		display: grid;
		gap: 24px;
		max-width: 420px;
	}

	.code :global(form) {
		display: grid;
		justify-items: start;
		gap: 24px;
	}

	.code :global(.field) {
		width: 100%;
	}

	li,
	li form {
		display: grid;
		gap: 8px;
	}

	li form {
		justify-items: start;
		gap: 16px;
		max-width: 480px;
		padding-block: 12px;
	}

	li form .field {
		width: 100%;
	}

	h3 {
		font-size: 18px;
	}

	li p a {
		text-decoration: underline;
	}

	dl div {
		display: grid;
		grid-template-columns: 88px minmax(0, 1fr);
		align-items: center;
		gap: 16px;
		padding-block: 6px;
	}

	dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 24px;
		min-width: 0;
	}

	dd span {
		min-width: 0;
		font-size: 18px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		user-select: all;
	}

	[role="alert"]:empty {
		display: none;
	}
</style>
