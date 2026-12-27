<script lang="ts">
	import MonthCalendar from "#lib/components/MonthCalendar.svelte";
	import { isAnswered } from "#lib/forms/answers.ts";
	import { OFFICE_EMAIL } from "#lib/forms/messages.ts";
	import { BY_EMAIL, type AnswerValue, type Question } from "#lib/forms/types.ts";
	import { formatPhone } from "#lib/phone.ts";

	interface Props {
		question: Question;
		value: AnswerValue;
		// Moves on straight away, for questions one tap can answer
		onpick: (value: AnswerValue) => void;
	}

	let { question, value = $bindable(), onpick }: Props = $props();

	let editing = $state(false);
	let own = $state("");
	let message = $state("");

	const details = $derived((value ?? {}) as Record<string, string>);
	const list = $derived((value ?? []) as string[]);
	const sent = $derived(
		(value ?? { url: "", instead: null }) as { url: string; instead: string | null }
	);
	const known = $derived(
		question.type === "confirm" ? question.fields.filter((f) => details[f.id]) : []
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

	function addOwn() {
		const item = own.trim();
		if (!item) return;
		const match = options.find((o) => o.label.toLowerCase() === item.toLowerCase());
		if (!match || !list.includes(match.value)) toggle(match?.value ?? item);
		if (!message) own = "";
	}
</script>

{#if question.type === "confirm"}
	{#if known.length && !editing}
		<dl class="details">
			{#each known as field (field.id)}
				<div>
					<dt class="mute">{field.label}</dt>
					<dd>{field.input === "tel" ? formatPhone(details[field.id]) : details[field.id]}</dd>
				</div>
			{/each}
		</dl>
		<button type="button" class="lnk" onclick={() => (editing = true)}>Change something</button>
	{:else}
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
	{/if}
{:else if question.type === "choice"}
	<div class="taps" role="group" aria-labelledby="ask">
		{#each question.choices as choice (choice.value)}
			<button
				type="button"
				class="tap"
				aria-pressed={value === choice.value}
				onclick={() => onpick(choice.value)}
			>
				{choice.label}
			</button>
		{/each}
	</div>
{:else if question.type === "choices"}
	<div class="taps" role="group" aria-labelledby="ask">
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
			<label for="own">Add your own</label>
			<div>
				<input id="own" bind:value={own} maxlength="60" autocomplete="off" />
				<button class="btn btn--line" disabled={!own.trim()}>Add</button>
			</div>
		</form>
	{/if}
{:else if question.type === "tell"}
	<div class="field">
		<textarea
			aria-labelledby="ask"
			rows="4"
			maxlength="5000"
			value={typeof value === "string" ? value : ""}
			oninput={(e) => (value = e.currentTarget.value)}></textarea>
	</div>
{:else if question.type === "link"}
	<p class="mute">
		Paste a link from Google Drive, Dropbox, iCloud or something similar. Make sure anyone with the
		link can open it.
	</p>
	<div class="field">
		<label for="link">{question.label}</label>
		<input
			id="link"
			type="url"
			inputmode="url"
			autocomplete="off"
			maxlength="2000"
			value={sent.url}
			oninput={(e) => {
				message = "";
				value = { url: e.currentTarget.value, instead: null };
			}}
			onchange={() => {
				if (sent.url.trim() && !isAnswered(question, $state.snapshot(value)))
					message = "That doesn't look like a link. Try copying it again.";
			}}
		/>
	</div>
	{#if !sent.url}
		<div class="taps" role="group" aria-labelledby="ask">
			{#each question.choices ?? [] as choice (choice.value)}
				<button
					type="button"
					class="tap"
					aria-pressed={sent.instead === choice.value}
					onclick={() => onpick({ url: "", instead: choice.value })}
				>
					{choice.label}
				</button>
			{/each}
			<!-- Doesn't move on by itself, so they see the address first -->
			<button
				type="button"
				class="tap"
				aria-pressed={sent.instead === BY_EMAIL}
				onclick={() => (value = { url: "", instead: BY_EMAIL })}
			>
				{question.byEmail ?? "Email them to Jacob"}
			</button>
		</div>
	{/if}
	<p class="address" role="status">
		{#if sent.instead === BY_EMAIL}
			Send to <a href="mailto:{OFFICE_EMAIL}">{OFFICE_EMAIL}</a> when you have a moment, then tap Next
			to carry on here.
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
{/if}
<p class="message" role="alert">{message}</p>

<style>
	.details,
	.fields,
	.taps {
		display: grid;
		gap: 12px;
	}

	.details {
		gap: 0;
		border-top: 1px solid var(--line);
	}

	.details div {
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
	}

	dt {
		font-size: 14px;
	}

	dd {
		font-size: 18px;
		overflow-wrap: anywhere;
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

	.lnk {
		justify-self: start;
	}

	.fields {
		gap: 20px;
	}

	.field label {
		font-size: 15px;
		color: var(--mute);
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
