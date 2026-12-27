<script lang="ts">
	import { onMount } from "svelte";
	import { EMAIL } from "#lib/forms/answers.ts";
	import type { PassOn } from "#lib/forms/types.ts";
	import { formatPhone } from "#lib/phone.ts";

	// Who to ask instead. It has the screen to itself, so there are never more than 3 fields
	interface Props {
		ask: string;
		onsend: (person: PassOn) => Promise<void>;
		oncancel: () => void;
	}

	let { ask, onsend, oncancel }: Props = $props();
	let person = $state({ name: "", phone: "", email: "" });
	let busy = $state(false);
	let problem = $state("");
	let heading: HTMLElement;

	onMount(() => {
		scrollTo(0, 0);
		heading.focus({ preventScroll: true });
	});

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		const to = {
			name: person.name.trim(),
			phone: formatPhone(person.phone),
			email: person.email.trim()
		};
		problem = !to.name
			? "Please add their name."
			: !to.phone && !to.email
				? "Please add a phone number or an email."
				: to.email && !EMAIL.test(to.email)
					? "That email doesn't look right."
					: "";
		if (problem) return;
		busy = true;
		try {
			await onsend(to);
		} catch {
			problem = "That didn't save. Check your connection and try again.";
		}
		busy = false;
	}
</script>

<form onsubmit={send} novalidate>
	<h1 class="stage-title" tabindex="-1" bind:this={heading}>Who should we ask?</h1>
	<p>We'll only send them this question: {ask}</p>
	<div class="field">
		<label for="p-name">Their name</label>
		<input id="p-name" bind:value={person.name} maxlength="100" autocomplete="off" />
	</div>
	<div class="field">
		<label for="p-phone">Phone</label>
		<input
			id="p-phone"
			type="tel"
			bind:value={person.phone}
			onchange={() => (person.phone = formatPhone(person.phone))}
			maxlength="40"
			autocomplete="off"
		/>
	</div>
	<div class="field">
		<label for="p-email">Or email</label>
		<input id="p-email" type="email" bind:value={person.email} maxlength="300" autocomplete="off" />
	</div>
	<p class="problem" role="alert">{problem}</p>
	<div class="pair">
		<button type="button" class="btn btn--line" disabled={busy} onclick={oncancel}>
			Never mind
		</button>
		<button class="btn" disabled={busy}>{busy ? "Sending…" : "Ask them"}</button>
	</div>
</form>

<style>
	form {
		display: grid;
		gap: 24px;
	}
</style>
