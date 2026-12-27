<script lang="ts">
	import { enhance } from "$app/forms";
	import Logo from "#lib/components/Logo.svelte";
	import { EMAIL_KINDS, KINDS, whatStillArrives, type EmailKind } from "#lib/unsubscribe.ts";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();

	const ABOUT: Record<EmailKind, string> = {
		reminders: "When Jacob is still waiting on something from you",
		questions: "When Jacob needs to know something for your project",
		updates: "How your project or website is going",
		follow_ups: "Now and then after a project, such as asking for a testimonial"
	};

	let all = $derived(data.off.includes("all"));
	let busy = $state(false);
	let failed = $state(false);
</script>

<svelte:head><title>Unsubscribe | Pixel Mountain</title></svelte:head>

<main>
	<Logo scale={0.5} />
	<h1 class="h2">
		{!data.lead
			? "Which emails would you like to stop?"
			: data.off.length
				? "You're unsubscribed"
				: "Stop emails from Pixel Mountain?"}
	</h1>
	{#if data.lead && data.off.length}<p class="result">Jacob won't email you again.</p>{/if}
	<form
		hidden={data.lead && !!data.off.length}
		method="POST"
		{@attach enhance(() => {
			busy = true;
			failed = false;
			return async ({ result, update }) => {
				busy = false;
				failed = result.type !== "success";
				// Stays on the page if it didn't save, so they can try again
				if (!failed) await update({ reset: false });
			};
		})}
	>
		{#if data.lead}
			<input type="hidden" name="stop" value="all" />
			<button class="btn" disabled={busy}>{busy ? "Saving…" : "Unsubscribe"}</button>
		{:else}
			<fieldset>
				<legend class="visually-hidden">Emails to stop</legend>
				{#each KINDS as kind (kind)}
					<label>
						<input
							type="checkbox"
							name="stop"
							value={kind}
							checked={all || data.off.includes(kind)}
							disabled={all}
						/>
						<span>{EMAIL_KINDS[kind]}<small class="mute">{ABOUT[kind]}</small></span>
					</label>
				{/each}
				<label>
					<input type="checkbox" name="stop" value="all" bind:checked={all} />
					<span>All emails</span>
				</label>
			</fieldset>
			<button class="btn" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
		{/if}
	</form>
	<p class="result" role="status">
		{#if form?.saved && !data.lead && !busy && !failed}Saved. {whatStillArrives(data.off)}{/if}
	</p>
	<p class="result" role="alert">
		{#if failed}That didn't save. Please try again.{/if}
	</p>
</main>

<style>
	main {
		display: grid;
		justify-items: start;
		gap: 28px;
		max-width: 640px;
		margin-inline: auto;
		padding: 24px var(--gutter) 48px;
	}

	h1 {
		margin-top: clamp(32px, 9vh, 88px);
	}

	form,
	fieldset {
		display: grid;
		justify-items: start;
		width: 100%;
	}

	form {
		gap: 28px;
	}

	form[hidden] {
		display: none;
	}

	label {
		display: flex;
		align-items: start;
		gap: 16px;
		width: 100%;
		padding: 16px 0;
		font-size: 18px;
		border-top: 1px solid var(--line);
		cursor: pointer;
	}

	label:last-child {
		border-bottom: 1px solid var(--line);
	}

	label:has(:disabled) {
		cursor: default;
	}

	input {
		flex: none;
		width: 22px;
		height: 22px;
		margin-top: 2px;
		accent-color: var(--brand);
	}

	small {
		display: block;
		font-size: 15px;
	}

	.btn:disabled {
		opacity: 0.6;
	}

	.result {
		font-size: 18px;
	}

	.result:empty {
		display: none;
	}
</style>
