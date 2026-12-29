<script lang="ts">
	import type { Snippet } from "svelte";
	import { toast } from "svelte-sonner";
	import type { Words } from "#lib/templates.ts";
	import ActionForm from "./ActionForm.svelte";
	import CopyButton from "./CopyButton.svelte";

	// An email he sends himself, from his own email app. He changes the words, copies them, and says once
	// it's sent
	interface Props {
		action: string;
		to: string;
		words: Words;
		// The whole message, with what always goes at the end
		text: (words: Words) => string;
		// Why it can't be sent like this, or null
		check: (words: Words) => string | null;
		extra?: Snippet;
		onsaved?: () => void;
	}

	let { action, to, words, text, check, extra, onsaved }: Props = $props();

	const id = $props.id();
	// Starts from the words given, and is then his to change
	// svelte-ignore state_referenced_locally
	let draft = $state({ subject: words.subject, body: words.body });
	let problem = $state("");

	async function copy() {
		problem = check(draft) ?? "";
		if (problem) return;
		try {
			await navigator.clipboard.writeText(text(draft));
			toast.success("Message copied");
		} catch {
			problem = "Your browser didn't allow copying. Select the message below instead.";
		}
	}
</script>

<div class="compose">
	<ActionForm {action} button="I've sent it" done="Marked as sent" line {onsaved} {extra}>
		<div class="field">
			<span class="mute">To</span>
			<p class="to"><span>{to}</span><CopyButton text={to} what="address" /></p>
		</div>
		<div class="field">
			<div class="head">
				<label for="subject-{id}">Subject</label>
				<CopyButton text={draft.subject} what="subject" />
			</div>
			<input
				id="subject-{id}"
				name="subject"
				maxlength="200"
				autocomplete="off"
				required
				bind:value={draft.subject}
			/>
		</div>
		<div class="field">
			<label for="body-{id}">Message</label>
			<textarea
				id="body-{id}"
				name="body"
				rows="8"
				maxlength="2000"
				required
				bind:value={draft.body}></textarea>
		</div>
		<div class="copy">
			<button type="button" class="btn" onclick={copy}>Copy message</button>
			<p class="problem" role="alert">{problem}</p>
			<p class="mute">
				Paste it into a new email in Gmail, and send it. Then come back and press "I've sent it", so
				you're reminded in a week if they don't answer.
			</p>
		</div>
	</ActionForm>
	<div class="preview">
		<p class="mute">What gets copied</p>
		<p class="text">{text(draft)}</p>
	</div>
</div>

<style>
	.compose {
		display: grid;
		gap: 24px;
		width: 100%;
		min-width: 0;
		max-width: 640px;
	}

	.to,
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 20px;
		overflow-wrap: anywhere;
	}

	.copy {
		display: grid;
		justify-items: start;
		gap: 12px;
	}

	.problem:empty {
		display: none;
	}

	.preview {
		display: grid;
		gap: 8px;
		overflow-wrap: anywhere;
	}

	.text {
		padding: 20px;
		white-space: pre-wrap;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
	}
</style>
