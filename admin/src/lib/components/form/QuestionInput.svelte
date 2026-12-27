<script lang="ts">
	import MonthCalendar from "#lib/components/MonthCalendar.svelte";
	import { OFFICE_EMAIL } from "#lib/forms/messages.ts";
	import { BY_EMAIL, type AnswerValue, type Question } from "#lib/forms/types.ts";
	import { formatPhone } from "#lib/phone.ts";

	interface Props {
		question: Question;
		value: AnswerValue;
		// What's wrong with it, if anything
		message: string;
		// Says how to share files. Once on a screen is enough
		explain?: boolean;
	}

	let { question, value = $bindable(), message = $bindable(), explain = false }: Props = $props();

	let own = $state("");

	const details = $derived((value ?? {}) as Record<string, string>);
	const list = $derived((value ?? []) as string[]);
	const sent = $derived(
		(value ?? { url: "", instead: null }) as { url: string; instead: string | null }
	);
	// Ones they added themselves are shown with the rest
	const options = $derived(
		question.type === "choices"
			? [
					...question.choices,
					...list
						.filter((v) => !question.choices.some((c) => c.value === v))
						.map((v) => ({ value: v, label: v }))
				]
			: []
	);
	const full = $derived(
		question.type === "choices" && !!question.max && list.length >= question.max
	);

	function toggle(item: string) {
		message = "";
		if (list.includes(item)) value = list.filter((v) => v !== item);
		else if (full && question.type === "choices")
			message = `You can have up to ${question.max}. Tap one to remove it first.`;
		else value = [...list, item];
	}

	// Tapping the same one again takes it back
	function instead(way: string) {
		message = "";
		value = { url: "", instead: sent.instead === way ? null : way };
	}

	function addOwn() {
		const item = own.trim();
		if (!item) return;
		const match = options.find((o) => o.label.toLowerCase() === item.toLowerCase());
		if (!match || !list.includes(match.value)) toggle(match?.value ?? item);
		if (!message) own = "";
	}
</script>

{#if question.type === "confirm"}
	<div class="fields">
		{#each question.fields as field (field.id)}
			<div class="field">
				<label for="f-{field.id}">{field.label}</label>
				<input
					id="f-{field.id}"
					type={field.input ?? "text"}
					maxlength="300"
					value={details[field.id] ?? ""}
					oninput={(e) => (value = { ...details, [field.id]: e.currentTarget.value })}
					onchange={(e) => {
						if (field.input === "tel")
							value = { ...details, [field.id]: formatPhone(e.currentTarget.value) };
					}}
				/>
			</div>
		{/each}
	</div>
{:else if question.type === "choice"}
	<div class="taps" role="group" aria-labelledby="ask-{question.id}">
		{#each question.choices as choice (choice.value)}
			<button
				type="button"
				class="tap"
				aria-pressed={value === choice.value}
				onclick={() => (value = value === choice.value ? null : choice.value)}
			>
				{choice.label}
			</button>
		{/each}
	</div>
{:else if question.type === "choices"}
	<div class="taps" role="group" aria-labelledby="ask-{question.id}">
		{#each options as choice (choice.value)}
			<button
				type="button"
				class="tap"
				aria-pressed={list.includes(choice.value)}
				onclick={() => toggle(choice.value)}
			>
				<span class="tick" aria-hidden="true"></span>{choice.label}
			</button>
		{/each}
	</div>
	{#if question.addYourOwn}
		<form
			class="own field"
			onsubmit={(e) => {
				e.preventDefault();
				addOwn();
			}}
		>
			<label for="own-{question.id}">Add your own</label>
			<div>
				<input id="own-{question.id}" bind:value={own} maxlength="60" autocomplete="off" />
				<button class="btn btn--line" disabled={!own.trim()}>Add</button>
			</div>
		</form>
	{/if}
{:else if question.type === "tell"}
	<div class="field">
		<textarea
			aria-labelledby="ask-{question.id}"
			rows="4"
			maxlength="5000"
			value={typeof value === "string" ? value : ""}
			oninput={(e) => (value = e.currentTarget.value)}></textarea>
	</div>
{:else if question.type === "link"}
	{#if explain}
		<p class="mute">
			Paste a link from Google Drive, Dropbox, iCloud or something similar. Make sure anyone with
			the link can open it.
		</p>
	{/if}
	<div class="field">
		<label for="link-{question.id}">{question.label}</label>
		<input
			id="link-{question.id}"
			type="url"
			inputmode="url"
			autocomplete="off"
			maxlength="2000"
			value={sent.url}
			oninput={(e) => {
				message = "";
				value = { url: e.currentTarget.value, instead: null };
			}}
		/>
	</div>
	{#if !sent.url}
		<div class="taps" role="group" aria-labelledby="ask-{question.id}">
			{#each question.choices ?? [] as choice (choice.value)}
				<button
					type="button"
					class="tap"
					aria-pressed={sent.instead === choice.value}
					onclick={() => instead(choice.value)}
				>
					{choice.label}
				</button>
			{/each}
			<button
				type="button"
				class="tap"
				aria-pressed={sent.instead === BY_EMAIL}
				onclick={() => instead(BY_EMAIL)}
			>
				{question.byEmail ?? "Email them to Jacob"}
			</button>
		</div>
	{/if}
	<p class="address" role="status">
		{#if sent.instead === BY_EMAIL}
			Send to <a href="mailto:{OFFICE_EMAIL}">{OFFICE_EMAIL}</a> when you have a moment.
		{/if}
	</p>
{:else if question.type === "date"}
	<div class="calendar">
		<MonthCalendar
			label={question.ask}
			value={typeof value === "string" ? value : ""}
			future
			onpick={(day) => (value = day)}
		/>
	</div>
	{#if question.skip}
		<!-- Already chosen until they pick a date -->
		<button type="button" class="tap" aria-pressed={!value} onclick={() => (value = null)}>
			{question.skip}
		</button>
	{/if}
{/if}
<p class="message" role="alert">{message}</p>

<style>
	/* Two across, so three questions fit on a screen */
	.taps {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.calendar {
		--day: 48px;
		max-width: 420px;
	}

	.address a {
		color: var(--link);
		text-decoration: underline;
		overflow-wrap: anywhere;
	}

	.fields {
		display: grid;
		gap: 20px;
	}

	.field label {
		font-size: 15px;
		color: var(--mute);
	}

	/* These are the questions, so they read like the others */
	.fields .field label {
		font-size: 19px;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--ink);
	}

	.own div {
		display: flex;
		gap: 12px;
	}

	.own input {
		flex: 1;
		min-width: 0;
	}

	.btn:disabled {
		opacity: 0.5;
	}

	.tick {
		flex: none;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border: 1px solid var(--line-strong);
		border-radius: 3px;
	}

	[aria-pressed="true"] .tick {
		border-color: var(--brand);
		background: var(--brand);
	}

	[aria-pressed="true"] .tick::after {
		content: "";
		width: 6px;
		height: 11px;
		margin-top: -3px;
		border: solid #fff;
		border-width: 0 2px 2px 0;
		rotate: 45deg;
	}

	.address:empty,
	.message:empty {
		display: none;
	}
</style>
