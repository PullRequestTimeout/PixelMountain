<script lang="ts">
	import { invalidateAll } from "$app/navigation";
	import { createVaultKey, generatePassphrase, unlockVault } from "#lib/vault.ts";
	import CopyButton from "./CopyButton.svelte";

	// Makes the vault's key in this browser. Neither secret here is ever sent to the server
	let made = $state.raw<
		(Awaited<ReturnType<typeof createVaultKey>> & { passphrase: string }) | null
	>(null);
	let typed = $state("");
	let busy = $state(false);
	let problem = $state("");

	async function make() {
		busy = true;
		problem = "";
		try {
			const passphrase = generatePassphrase();
			made = { ...(await createVaultKey(passphrase)), passphrase };
		} catch {
			problem = "Your browser couldn't make the key. Try another browser.";
		}
		busy = false;
	}

	async function finish(event: SubmitEvent) {
		event.preventDefault();
		if (!made || busy) return;
		busy = true;
		problem = "";
		try {
			// Proves that what he saved really opens it
			await unlockVault(made.wrappedIdentity, typed);
		} catch {
			problem = "That isn't the passphrase above. Paste it from your password manager.";
			busy = false;
			return;
		}
		const { recipient, wrappedIdentity } = made;
		const response = await fetch("/api/vault", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ do: "create", recipient, wrappedIdentity })
		}).catch(() => null);
		busy = false;
		if (response?.ok) return invalidateAll();
		problem =
			response?.status === 403
				? "It's been a while since your last code. Reload the page and start again."
				: response?.status === 409
					? "There's already a vault. Reload the page."
					: "That didn't save. Please try again.";
	}
</script>

{#if made}
	<ol>
		<li>
			<h2 class="panel-title">Save the passphrase</h2>
			<p>Put it in your password manager. You'll use it each time you open the vault.</p>
			<p class="secret"><code>{made.passphrase}</code></p>
			<CopyButton text={made.passphrase} what="passphrase" />
		</li>
		<li>
			<h2 class="panel-title">Save the recovery key</h2>
			<p>
				It opens the vault if you lose the passphrase. If you lose both, nobody can open what's
				inside, and clients would have to send it again.
			</p>
			<p class="secret"><code>{made.identity}</code></p>
			<CopyButton text={made.identity} what="recovery key" />
		</li>
		<li>
			<h2 class="panel-title">Check that it works</h2>
			<form onsubmit={finish}>
				<div class="field">
					<label for="check">Paste the passphrase from your password manager</label>
					<input
						id="check"
						type="password"
						bind:value={typed}
						autocomplete="off"
						autocapitalize="none"
						spellcheck="false"
						required
					/>
				</div>
				<p role="alert">{problem}</p>
				<button class="btn" disabled={busy}>{busy ? "Checking…" : "Finish"}</button>
			</form>
		</li>
	</ol>
{:else}
	<div class="start">
		<p>
			Clients' logins are locked in their browser, and only your passphrase opens them. It's made
			here and never leaves this browser, so have your password manager ready.
		</p>
		<button type="button" class="btn" onclick={make} disabled={busy}>
			{busy ? "Making the key…" : "Set up the vault"}
		</button>
		<p role="alert">{problem}</p>
	</div>
{/if}

<style>
	ol,
	.start,
	form {
		display: grid;
		justify-items: start;
		gap: 20px;
		max-width: 680px;
	}

	ol {
		gap: 48px;
	}

	li {
		display: grid;
		justify-items: start;
		gap: 12px;
		width: 100%;
		min-width: 0;
	}

	form,
	.field {
		width: 100%;
	}

	.secret {
		width: 100%;
		padding: 16px 20px;
		background: var(--surface);
		border-radius: 4px;
		overflow-wrap: anywhere;
		user-select: all;
	}

	code {
		font-family: inherit;
		font-size: 18px;
	}

	[role="alert"]:empty {
		display: none;
	}
</style>
