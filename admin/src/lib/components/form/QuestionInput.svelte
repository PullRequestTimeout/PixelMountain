<script lang="ts">
	import { fileProblem } from "#lib/forms/answers.ts";
	import type { AnswerValue, FormHost, Question, StoredFile } from "#lib/forms/types.ts";
	import { formatPhone } from "#lib/phone.ts";
	import VoiceNote from "./VoiceNote.svelte";

	interface Props {
		question: Question;
		value: AnswerValue;
		host: FormHost;
		// Moves on straight away, for questions one tap can answer
		onpick: (value: AnswerValue) => void;
		onbusy: (busy: boolean) => void;
	}

	let { question, value = $bindable(), host, onpick, onbusy }: Props = $props();

	let editing = $state(false);
	let own = $state("");
	let message = $state("");
	let uploading = $state(0);

	const details = $derived((value ?? {}) as Record<string, string>);
	const list = $derived((value ?? []) as string[]);
	const told = $derived(
		(value ?? { text: "", voice: null }) as { text: string; voice: StoredFile | null }
	);
	const sent = $derived(
		(value ?? { files: [], instead: null }) as { files: StoredFile[]; instead: string | null }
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

	async function addFiles(event: Event & { currentTarget: HTMLInputElement }) {
		if (question.type !== "upload") return;
		const chosen = [...(event.currentTarget.files ?? [])];
		event.currentTarget.value = "";
		message = "";
		onbusy(true);
		for (const file of chosen) {
			if (sent.files.length >= question.max) {
				message = `That's the most we can take here (${question.max}).`;
				break;
			}
			const problem = fileProblem(question, file);
			if (problem) {
				message = problem;
				continue;
			}
			uploading += 1;
			try {
				const saved = await host.upload(question.id, file);
				value = { files: [...sent.files, saved], instead: null };
			} catch {
				message = `${file.name} didn't send. Please try again.`;
			}
			uploading -= 1;
		}
		onbusy(false);
	}

	async function removeFile(id: string) {
		message = "";
		try {
			await host.removeFile(question.id, id);
			value = { ...sent, files: sent.files.filter((f) => f.id !== id) };
		} catch {
			message = "That didn't work. Please try again.";
		}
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
			value={told.text}
			oninput={(e) => (value = { ...told, text: e.currentTarget.value })}></textarea>
	</div>
	<VoiceNote
		saved={!!told.voice}
		{onbusy}
		onrecorded={async (file) => {
			const voice = await host.upload(question.id, file);
			value = { ...told, voice };
		}}
		onremove={async () => {
			if (told.voice) await host.removeFile(question.id, told.voice.id);
			value = { ...told, voice: null };
		}}
	/>
{:else if question.type === "upload"}
	{#if sent.files.length}
		<ul class="files">
			{#each sent.files as file (file.id)}
				<li>
					<span>{file.name}</span>
					<button type="button" class="lnk" onclick={() => removeFile(file.id)}>
						Remove<span class="visually-hidden"> {file.name}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<div class="taps">
		<label class="tap tap--main">
			<input
				class="visually-hidden"
				type="file"
				multiple={question.max > 1}
				accept={question.accept === "images" ? "image/*" : undefined}
				disabled={uploading > 0}
				onchange={addFiles}
			/>
			{#if uploading}Sending…{:else if sent.files.length}Add more{:else}Yes, choose {question.accept ===
				"images"
					? "photos"
					: "a file"}{/if}
		</label>
		{#if !sent.files.length && !uploading}
			{#each question.choices ?? [] as choice (choice.value)}
				<button
					type="button"
					class="tap"
					aria-pressed={sent.instead === choice.value}
					onclick={() => onpick({ files: [], instead: choice.value })}
				>
					{choice.label}
				</button>
			{/each}
		{/if}
	</div>
{:else if question.type === "date"}
	<div class="field">
		<input
			type="date"
			aria-labelledby="ask"
			value={typeof value === "string" ? value : ""}
			oninput={(e) => (value = e.currentTarget.value || null)}
		/>
	</div>
{/if}
<p class="message" role="alert">{message}</p>

<style>
	.details,
	.fields,
	.taps,
	.files {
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

	.tap--main:has(:focus-visible) {
		outline: 2px solid var(--link);
		outline-offset: 3px;
	}

	.files li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}

	.files span:first-child {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.message:empty {
		display: none;
	}
</style>
