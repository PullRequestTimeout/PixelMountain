<script lang="ts">
	import { formatPhone } from "#lib/phone.ts";
	import { onMount, untrack } from "svelte";
	import { EMAIL, isAnswered } from "#lib/forms/answers.ts";
	import type { Answer, AnswerValue, FormHost, Question } from "#lib/forms/types.ts";
	import LoginInput from "./LoginInput.svelte";
	import QuestionInput from "./QuestionInput.svelte";

	// One question. The form makes a new one of these each time, so nothing carries over between them
	interface Props {
		question: Question;
		answer: Answer | undefined;
		known: Record<string, string>;
		host: FormHost;
		onanswered: (answer: Answer) => Promise<void>;
	}

	let { question, answer, known, host, onanswered }: Props = $props();

	let draft = $state<AnswerValue>(untrack(starting));
	// Kept apart from every other answer, and gone as soon as it's sent
	let login = $state({ username: "", password: "", note: "" });
	let busy = $state(false);
	let problem = $state("");
	let passing = $state(false);
	let person = $state({ name: "", phone: "", email: "" });
	let heading: HTMLElement;

	const ready = $derived(isAnswered(question, $state.snapshot(draft)));

	// A half-pasted link shows the button, but doesn't let them press it yet
	const typing = $derived(!!draft && typeof draft === "object" && "url" in draft && !!draft.url);

	function starting(): AnswerValue {
		if (answer && !answer.skipped && !answer.passedTo)
			return $state.snapshot(answer.value) as AnswerValue;
		if (question.type === "confirm")
			return Object.fromEntries(question.fields.map((f) => [f.id, known[f.id] ?? ""]));
		if (question.type === "choices") return [...(question.ticked ?? [])];
		return null;
	}

	// Screen readers announce the new question
	onMount(() => heading.focus());

	async function attempt(work: () => Promise<void>) {
		if (busy) return;
		busy = true;
		problem = "";
		try {
			await work();
		} catch {
			problem = "That didn't save. Check your connection and try again.";
		}
		busy = false;
	}

	const save = (value: AnswerValue, skipped = false) =>
		attempt(async () => {
			const entry = { value: skipped ? null : ($state.snapshot(value) as AnswerValue), skipped };
			await host.save(question.id, entry);
			await onanswered(entry);
		});

	const sendLogin = () =>
		attempt(async () => {
			await host.sendLogin!(question.id, $state.snapshot(login));
			login = { username: "", password: "", note: "" };
			await onanswered({ value: { sent: true }, skipped: false });
		});

	function pass(event: SubmitEvent) {
		event.preventDefault();
		const to = {
			name: person.name.trim(),
			phone: formatPhone(person.phone),
			email: person.email.trim()
		};
		if (!to.name) problem = "Please add their name.";
		else if (!to.phone && !to.email) problem = "Please add a phone number or an email.";
		else if (to.email && !EMAIL.test(to.email)) problem = "That email doesn't look right.";
		else
			attempt(async () => {
				await host.passOn(question.id, to);
				await onanswered({ value: null, skipped: false, passedTo: to.name });
			});
	}
</script>

<div class="question">
	<h1 class="h2" id="ask" tabindex="-1" bind:this={heading}>{question.ask}</h1>
	{#if passing}
		<form class="pass" onsubmit={pass} novalidate>
			<p>Who should we ask? We'll send them just this question.</p>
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
				<input
					id="p-email"
					type="email"
					bind:value={person.email}
					maxlength="300"
					autocomplete="off"
				/>
			</div>
			<p class="problem" role="alert">{problem}</p>
			<button class="btn next" disabled={busy}>{busy ? "Sending…" : "Ask them"}</button>
			<button type="button" class="lnk" onclick={() => ((passing = false), (problem = ""))}>
				Never mind, I'll answer
			</button>
		</form>
	{:else}
		{#if question.example}<p class="mute">For example: {question.example}</p>{/if}
		{#if question.look}
			<a class="look" href={question.look} target="_blank" rel="noopener noreferrer">
				Take a look first<span class="visually-hidden">{" "}(opens in a new tab)</span>
			</a>
		{/if}
		{#if question.type === "login"}
			{#if host.sendLogin}
				<LoginInput bind:login sent={!!answer && !answer.skipped && !answer.passedTo} />
			{/if}
		{:else}
			<QuestionInput
				{question}
				bind:value={draft}
				onpick={(value) => {
					draft = value;
					save(value);
				}}
			/>
		{/if}
		<p class="problem" role="alert">{problem}</p>
		<div class="actions">
			<!-- Where one tap answers it, Next only appears once there's something to send -->
			{#if question.type === "login"}
				{#if host.sendLogin}
					<button
						type="button"
						class="btn next"
						disabled={!login.username.trim() || !login.password || busy}
						onclick={sendLogin}
					>
						{busy ? "Sending…" : "Send"}
					</button>
				{/if}
			{:else if ready || !["choice", "link"].includes(question.type) || typing}
				<button
					type="button"
					class="btn next"
					disabled={!ready || busy}
					onclick={() => save(draft)}
				>
					{question.type === "confirm" ? "Yes, that's right" : "Next"}
				</button>
			{/if}
			<button type="button" class="lnk" disabled={busy} onclick={() => save(null, true)}>
				{question.skip ?? "Not sure, Jacob can sort it out"}
			</button>
			<button type="button" class="lnk" disabled={busy} onclick={() => (passing = true)}>
				Someone else knows this
			</button>
		</div>
	{/if}
</div>

<style>
	.question,
	.pass {
		display: grid;
		align-content: start;
		gap: 24px;
	}

	.question {
		animation: rise 0.6s var(--ease-out) both;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
	}

	h1:focus {
		outline: none;
	}

	.next {
		justify-content: center;
		min-height: 56px;
		width: 100%;
		font-size: 18px;
	}

	.btn:disabled,
	.lnk:disabled {
		opacity: 0.5;
	}

	.field label {
		font-size: 15px;
		color: var(--mute);
	}

	.look {
		color: var(--link);
		text-decoration: underline;
		font-size: 18px;
	}

	.actions {
		display: grid;
		justify-items: start;
		gap: 12px;
	}

	.pass .lnk {
		justify-self: start;
	}

	.problem:empty {
		display: none;
	}
</style>
