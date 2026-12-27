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
		type Answers,
		type AnswerValue,
		type FormHost,
		type Question
	} from "#lib/forms/types.ts";
	import { stagesFor } from "#lib/forms/stages.ts";
	import Steps from "#lib/components/Steps.svelte";
	import StageStep from "./StageStep.svelte";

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

	// What's filled in so far, saved or not
	let drafts = $state<Record<string, AnswerValue>>(
		untrack(() => Object.fromEntries(questions.map((q) => [q.id, starting(q)])))
	);

	function starting(q: Question): AnswerValue {
		const answer = saved[q.id];
		const value =
			answer && !answer.skipped && !answer.passedTo
				? ($state.snapshot(answer.value) as AnswerValue)
				: null;
		if (q.type === "confirm") {
			const details = (value ?? (answer ? {} : known)) as Record<string, string>;
			return Object.fromEntries(q.fields.map((f) => [f.id, details[f.id] ?? ""]));
		}
		return q.type === "choices" && !answer ? [...(q.ticked ?? [])] : value;
	}

	// A question that follows from an answer appears as soon as it's given
	const stages = $derived(
		stagesFor(questions)
			.map((stage) => ({ ...stage, parts: visibleQuestions(stage.parts, drafts) }))
			.filter((stage) => stage.parts.length)
	);
	const shown = $derived(visibleQuestions(questions, plainValues(answers)));
	const left = $derived(shown.filter((q) => !answers[q.id]).length);
	const emailing = $derived(shown.some((q) => answers[q.id] && isByEmail(answers[q.id])));
	const returning = untrack(() => Object.keys(saved).length > 0);

	// -1 is the greeting. Kept in the browser's history, so the phone's
	// Back button goes to the previous screen instead of leaving the form
	const step = $derived((page.state as { step?: number }).step ?? -1);
	const stage = $derived(stages[step]);
	const firstLeft = () => stages.findIndex(({ parts }) => parts.some((q) => !answers[q.id]));
	let reached = $state(0);

	const go = (to: number) => goto(page.url.href, { state: { step: to }, shallow: true });

	function begin() {
		const next = firstLeft();
		reached = next === -1 ? stages.length - 1 : next;
		return go(reached);
	}

	async function advance() {
		if (step + 1 < stages.length) {
			reached = Math.max(reached, step + 1);
			return go(step + 1);
		}
		const missed = firstLeft();
		if (missed !== -1) return go(missed);
		await host.finish();
		done = true;
		await tick();
		thanks?.focus();
	}
</script>

<div class="form">
	<header><Logo scale={0.5} /></header>
	<main>
		{#if stage && !done && stages.length > 1}
			<div class="top">
				<p>{website ? "Your website" : "Your project"}</p>
				<Steps steps={stages.map((s) => s.label)} current={step} {reached} onpick={go} />
			</div>
		{/if}
		<div class="body">
			{#if done}
				<h1 class="stage-title" tabindex="-1" bind:this={thanks}>Thank you, that's everything</h1>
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
				<h1 class="stage-title">Hi {name.trim().split(/\s+/)[0]}</h1>
				<p class="lede">
					{#if returning}
						Welcome back. {left} quick {left === 1 ? "question" : "questions"} left.
					{:else}
						{shown.length} quick {shown.length === 1 ? "question" : "questions"}
						{topic(website)}. It takes about {minutes(shown.length)}
						{minutes(shown.length) === 1 ? "minute" : "minutes"}.
					{/if}
				</p>
				<p class="mute">You can leave anything you're not sure about.</p>
				<button type="button" class="btn next" onclick={begin}>
					{returning ? "Carry on" : "Start"}
				</button>
			{:else if stage}
				{#key step}
					<StageStep
						{stage}
						{questions}
						bind:answers
						bind:drafts
						{host}
						last={step === stages.length - 1}
						onback={step > 0 ? () => go(step - 1) : undefined}
						onnext={advance}
					/>
				{/key}
			{/if}
		</div>
	</main>
</div>

<style>
	.form {
		display: grid;
		align-content: start;
		gap: 24px;
		min-height: 100dvh;
		max-width: 640px;
		margin-inline: auto;
		padding: 20px var(--gutter) max(32px, env(safe-area-inset-bottom));
		font-size: 17px;
	}

	main {
		min-width: 0;
		background: var(--bg-2);
		border: 1px solid var(--line);
		border-radius: 6px;
		overflow: hidden;
	}

	.top {
		display: grid;
		gap: 20px;
		padding: 24px 8px 20px;
		background: var(--surface);
	}

	.top p {
		font-size: 22px;
		font-weight: 500;
		letter-spacing: -0.02em;
		text-align: center;
	}

	.body {
		display: grid;
		gap: 20px;
		padding: 28px 20px;
	}

	.form :global(.stage-title) {
		font-size: 26px;
		line-height: 1.15;
	}

	.form :global(.pair .btn) {
		min-height: 52px;
	}

	.email {
		color: var(--link);
		text-decoration: underline;
	}

	.form :global(h1:focus) {
		outline: none;
	}

	.next {
		justify-content: center;
		min-height: 52px;
		width: 100%;
	}

	.form :global(.problem:empty) {
		display: none;
	}

	/* The large answer buttons, shared with the inputs inside */
	.form :global(.tap) {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		min-height: 52px;
		padding: 8px 14px;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		font-weight: 500;
		line-height: 1.25;
		text-align: left;
		overflow-wrap: anywhere;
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

	@media (min-width: 720px) {
		.form {
			padding-block: 40px;
		}

		.top {
			padding: 32px 24px 24px;
		}

		.body {
			padding: 36px 40px 40px;
		}
	}
</style>
