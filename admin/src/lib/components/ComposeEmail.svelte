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
		// What the email looks like with these words
		html: (words: Words) => string;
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
	<EmailPreview {to} subject={previewed.subject} html={html(previewed)} />
</div>

<style>
	.compose {
		display: grid;
		gap: 24px;
		width: 100%;
		min-width: 0;
		max-width: 640px;
	}
</style>
