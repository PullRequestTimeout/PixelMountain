<script lang="ts">
	import { tick, untrack } from "svelte";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import Logo from "#lib/components/Logo.svelte";
	import { minutes, OFFICE_EMAIL, topic } from "#lib/forms/messages.ts";
	import { isByEmail } from "#lib/forms/progress.ts";
	import {
		plainValues,
		visibleQuestions,
		type Answer,
		type Answers,
		type FormHost,
		type Question
	} from "#lib/forms/types.ts";
	import QuestionStep from "./QuestionStep.svelte";

	interface Props {
		// Who it's for, shown in the greeting
		name: string;
		questions: Question[];
		// Already answered, when they come back to finish
		saved?: Answers;
		// Known details, for "Is this right?"
		known?: Record<string, string>;
		host: FormHost;
		// They came back to a form that's already been sent
		finished?: boolean;
		// Whether the questions are about a website
		website?: boolean;
	}

	let {
		name,
		questions,
		saved = {},
		known = {},
		host,
		finished = false,
		website = true
	}: Props = $props();

	let answers = $state<Answers>(untrack(() => $state.snapshot(saved) as Answers));
	// A finished form can't be changed, so Back stays on the thank you
	let done = $state(untrack(() => finished));
	let thanks = $state<HTMLElement>();

	const shown = $derived(visibleQuestions(questions, plainValues(answers)));
	const left = $derived(shown.filter((q) => !answers[q.id]).length);
	const emailing = $derived(shown.some((q) => answers[q.id] && isByEmail(answers[q.id])));
	const returning = untrack(() => Object.keys(saved).length > 0);

	// -1 is the greeting. Kept in the browser's history, so the phone's
	// Back button goes to the previous question instead of leaving the form
	const step = $derived((page.state as { step?: number }).step ?? -1);
	const question = $derived<Question | undefined>(shown[step]);

	const go = (to: number) => goto(page.url.href, { state: { step: to }, shallow: true });

	function begin() {
		const next = shown.findIndex((q) => !answers[q.id]);
		return go(next === -1 ? shown.length - 1 : next);
	}

	async function record(q: Question, answer: Answer) {
		answers[q.id] = answer;
		// A changed answer can add or remove later questions, so look the place up again
		const next = shown.findIndex((s) => s.id === q.id) + 1;
		if (next < shown.length) return go(next);
		const missed = shown.findIndex((s) => !answers[s.id]);
		if (missed !== -1) return go(missed);
		await host.finish();
		done = true;
		await tick();
		thanks?.focus();
	}
</script>

<div class="form">
	<header>
		<div class="bar">
			<Logo scale={0.5} />
			{#if question && !done}
				<p class="mute">
					About {minutes(shown.length - step)}
					{minutes(shown.length - step) === 1 ? "minute" : "minutes"} left
				</p>
			{/if}
		</div>
		{#if question && !done}
			<div
				class="progress"
				role="progressbar"
				aria-label="Progress"
				aria-valuemin="0"
				aria-valuemax={shown.length}
				aria-valuenow={step}
			>
				<span style:scale="{(step + 1) / (shown.length + 1)} 1"></span>
			</div>
		{/if}
	</header>

	<main>
		{#if done}
			<h1 class="h2" tabindex="-1" bind:this={thanks}>Thank you, that's everything</h1>
			<p class="lede">
				Jacob will take it from here, and will be in touch if anything else is needed.
			</p>
			{#if emailing}
				<p>
					When you have a moment, email your files to
					<a class="email" href="mailto:{OFFICE_EMAIL}">{OFFICE_EMAIL}</a>.
				</p>
			{/if}
			<p class="mute">You can close this page.</p>
		{:else if step < 0}
			<h1 class="h2">Hi {name.trim().split(/\s+/)[0]}</h1>
			<p class="lede">
				{#if returning}
					Welcome back. {left} quick {left === 1 ? "question" : "questions"} left.
				{:else}
					{shown.length} quick {shown.length === 1 ? "question" : "questions"}
					{topic(website)}. It takes about {minutes(shown.length)}
					{minutes(shown.length) === 1 ? "minute" : "minutes"}.
				{/if}
			</p>
			<p class="mute">You can skip anything you're not sure about.</p>
			<button type="button" class="btn next" onclick={begin}>
				{returning ? "Carry on" : "Start"}
			</button>
		{:else if question}
			{#key question.id}
				<QuestionStep
					{question}
					answer={answers[question.id]}
					{known}
					{host}
					onanswered={(answer) => record(question, answer)}
				/>
			{/key}
		{/if}
	</main>
</div>

<style>
	.form {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		max-width: 640px;
		margin-inline: auto;
		padding: 20px var(--gutter) max(32px, env(safe-area-inset-bottom));
	}

	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		min-height: 32px;
		font-size: 15px;
	}

	.progress {
		height: 3px;
		margin-top: 16px;
		background: var(--line);
	}

	.progress span {
		display: block;
		height: 100%;
		background: var(--brand);
		transform-origin: left;
		transition: scale 0.6s var(--ease-out);
	}

	main {
		display: grid;
		align-content: start;
		gap: 24px;
	}

	main {
		padding-top: clamp(32px, 9vh, 88px);
		font-size: 17px;
	}

	.email {
		color: var(--link);
		text-decoration: underline;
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

	/* The large answer buttons, shared with the inputs inside */
	.form :global(.tap) {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 58px;
		padding: 12px 18px;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		font-size: 18px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 0.3s,
			background-color 0.3s;
	}

	.form :global(.tap[aria-pressed="true"]) {
		border-color: var(--brand);
		background: color-mix(in srgb, var(--brand) 14%, transparent);
	}

	@media (hover: hover) {
		.form :global(.tap:hover) {
			border-color: var(--ink);
		}
	}
</style>
