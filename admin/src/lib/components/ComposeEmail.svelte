<script lang="ts">
	import type { Snippet } from "svelte";
	import type { Words } from "#lib/templates.ts";
	import ActionForm from "./ActionForm.svelte";
	import EmailPreview from "./EmailPreview.svelte";

	// An email ready to send, whose words can be changed first. The preview is exactly what's sent
	interface Props {
		action: string;
		to: string;
		words: Words;
		button?: string;
		done?: string;
		// What the email looks like with these words. Plain text if it has no design
		html?: (words: Words) => string;
		text?: (words: Words) => string;
		// Extra fields and notes, above the button
		children?: Snippet;
		extra?: Snippet;
		onsaved?: () => void;
	}

	let {
		action,
		to,
		words,
		button = "Send email",
		done = "Email sent",
		html,
		text,
		children,
		extra,
		onsaved
	}: Props = $props();

	const id = $props.id();
	// Starts from the words given, and is then his to change
	// svelte-ignore state_referenced_locally
	let draft = $state({ subject: words.subject, body: words.body });
	// Catches up when he leaves a field
	// svelte-ignore state_referenced_locally
	let previewed = $state({ subject: words.subject, body: words.body });
	const catchUp = () => (previewed = { ...draft });
</script>

<div class="compose">
	<ActionForm {action} {button} {done} {onsaved} {extra}>
		<div class="field">
			<label for="subject-{id}">Subject</label>
			<input
				id="subject-{id}"
				name="subject"
				maxlength="200"
				autocomplete="off"
				required
				bind:value={draft.subject}
				onchange={catchUp}
			/>
		</div>
		<div class="field">
			<label for="body-{id}">Message</label>
			<textarea
				id="body-{id}"
				name="body"
				rows="6"
				maxlength="2000"
				required
				bind:value={draft.body}
				onchange={catchUp}></textarea>
		</div>
		{@render children?.()}
	</ActionForm>
	<!-- Under the button, so catching up never moves it -->
	{#if html}
		<EmailPreview {to} subject={previewed.subject} html={html(previewed)} />
	{:else if text}
		<div class="plain">
			<p class="mute">To {to}</p>
			<p class="subject">{previewed.subject}</p>
			<p class="text">{text(previewed)}</p>
		</div>
	{/if}
</div>

<style>
	.compose {
		display: grid;
		gap: 24px;
		width: 100%;
		min-width: 0;
		max-width: 640px;
	}

	.plain {
		display: grid;
		gap: 8px;
		overflow-wrap: anywhere;
	}

	.subject {
		font-size: 17px;
		font-weight: 600;
	}

	.text {
		margin-top: 8px;
		padding: 20px;
		white-space: pre-wrap;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
	}
</style>
