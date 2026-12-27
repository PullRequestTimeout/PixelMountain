<script lang="ts">
	import { onMount, tick } from "svelte";
	import { isAnswered } from "#lib/forms/answers.ts";
	import { headingFor, isBlank, type FormStage } from "#lib/forms/stages.ts";
	import type { Answers, AnswerValue, FormHost, Question } from "#lib/forms/types.ts";
	import LoginInput from "./LoginInput.svelte";
	import PassOn from "./PassOn.svelte";
	import QuestionInput from "./QuestionInput.svelte";

	// One screen of the form. Next saves everything on it, and anything left empty goes to Jacob
	interface Props {
		stage: FormStage;
		// The whole form's questions. A stage can show only some of a question's fields
		questions: Question[];
		answers: Answers;
		// What's filled in, by question. Kept by the form, so going back loses nothing
		drafts: Record<string, AnswerValue>;
		host: FormHost;
		last: boolean;
		onback?: () => void;
		onnext: () => Promise<void>;
	}

	let {
		stage,
		questions,
		answers = $bindable(),
		drafts = $bindable(),
		host,
		last,
		onback,
		onnext
	}: Props = $props();

	// Kept apart from every other answer, and gone as soon as it's sent
	let login = $state({ username: "", password: "", note: "" });
	let busy = $state(false);
	let problem = $state("");
	// About one answer, shown under it
	let problems = $state<Record<string, string>>({});
	let passing = $state<Question | null>(null);
	// Passed on, but now they'd rather answer it themselves
	let taken = $state<string[]>([]);
	let box = $state<HTMLElement>();
	let heading = $state<HTMLElement>();

	const top = $derived(headingFor(stage));
	const loginPart = $derived(stage.parts.find((q) => q.type === "login"));
	const typing = $derived(!!(login.username || login.password || login.note));
	const loginSent = $derived.by(() => {
		const answer = loginPart && answers[loginPart.id];
		return !!answer && !answer.skipped && !answer.passedTo;
	});
	const passedTo = (q: Question) => (taken.includes(q.id) ? undefined : answers[q.id]?.passedTo);
	const loginWaiting = $derived(!!loginPart && !passedTo(loginPart));
	const firstLink = $derived(stage.parts.find((q) => q.type === "link")?.id);

	// Screen readers announce the new screen
	onMount(() => {
		scrollTo(0, 0);
		heading?.focus({ preventScroll: true });
	});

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

	async function save(id: string, value: AnswerValue, skipped: boolean) {
		const entry = { value: skipped ? null : ($state.snapshot(value) as AnswerValue), skipped };
		const before = answers[id];
		if (
			before &&
			!before.passedTo &&
			before.skipped === skipped &&
			JSON.stringify(before.value) === JSON.stringify(entry.value)
		)
			return;
		await host.save(id, entry);
		answers[id] = entry;
	}

	const next = () =>
		attempt(async () => {
			const waiting = stage.parts.filter((q) => q.type !== "login" && !passedTo(q));
			// The full question, because some of its fields can be on another screen
			const all = waiting.map((part) => questions.find((q) => q.id === part.id) ?? part);
			problems = {};
			for (const q of all)
				if (!isBlank(drafts[q.id]) && !isAnswered(q, $state.snapshot(drafts[q.id])))
					problems[q.id] =
						q.type === "link"
							? "That doesn't look like a link. Try copying it again."
							: "Please check this answer.";
			const [wrong] = Object.keys(problems);
			if (wrong) {
				box
					?.querySelector(`[data-question="${wrong}"]`)
					?.querySelector<HTMLElement>("input, textarea, button")
					?.focus();
				return;
			}
			for (const q of all) await save(q.id, drafts[q.id], isBlank(drafts[q.id]));
			await onnext();
		});

	const sendLogin = (id: string) =>
		attempt(async () => {
			await host.sendLogin!(id, $state.snapshot(login));
			login = { username: "", password: "", note: "" };
			answers[id] = { value: { sent: true }, skipped: false };
			await onnext();
		});

	const skipLogin = (id: string) =>
		attempt(async () => {
			await save(id, null, true);
			await onnext();
		});

	async function close() {
		passing = null;
		await tick();
		heading?.focus();
	}
</script>

{#if passing}
	<PassOn
		ask={passing.ask}
		onsend={async (person) => {
			const q = passing!;
			await host.passOn(q.id, person);
			answers[q.id] = { value: null, skipped: false, passedTo: person.name };
			drafts[q.id] = null;
			taken = taken.filter((id) => id !== q.id);
			await close();
		}}
		oncancel={close}
	/>
{:else}
	<div class="stage" bind:this={box}>
		<div class="intro">
			<h1
				class="stage-title"
				id={top.lone ? `ask-${top.lone}` : undefined}
				tabindex="-1"
				bind:this={heading}
			>
				{top.title}
			</h1>
			{#if !loginPart}
				<p class="mute">Leave anything you're not sure about empty. Jacob can sort it out.</p>
			{/if}
		</div>
		{#each stage.parts as question (question.id)}
			<div class="question" data-question={question.id}>
				{#if question.type !== "confirm" && top.lone !== question.id}
					<h2 id="ask-{question.id}">{question.ask}</h2>
				{/if}
				{#if passedTo(question)}
					<p>We'll ask {passedTo(question)}.</p>
					<button type="button" class="other" onclick={() => (taken = [...taken, question.id])}>
						I'll answer it instead
					</button>
				{:else}
					{#if question.example}<p class="mute">For example: {question.example}</p>{/if}
					{#if question.look}
						<a class="look" href={question.look} target="_blank" rel="noopener noreferrer">
							Take a look first<span class="visually-hidden">{" "}(opens in a new tab)</span>
						</a>
					{/if}
					{#if question.type === "login"}
						{#if host.sendLogin}<LoginInput bind:login sent={loginSent} />{/if}
					{:else}
						<QuestionInput
							{question}
							bind:value={drafts[question.id]}
							bind:message={() => problems[question.id] ?? "", (m) => (problems[question.id] = m)}
							explain={question.id === firstLink}
						/>
					{/if}
					{#if question.type !== "confirm"}
						<button
							type="button"
							class="other"
							disabled={busy}
							onclick={() => (passing = question)}
						>
							Someone else knows this{#if top.lone !== question.id}<span class="visually-hidden">
									{" "}({question.ask})
								</span>{/if}
						</button>
					{/if}
				{/if}
			</div>
		{/each}
		<p class="problem" role="alert">{problem}</p>
		<div class="pair">
			{#if onback}
				<button type="button" class="btn btn--line" disabled={busy} onclick={onback}>
					Previous
				</button>
			{/if}
			{#if loginPart && loginWaiting && host.sendLogin && (typing || !loginSent)}
				<button
					type="button"
					class="btn"
					disabled={!login.username.trim() || !login.password || busy}
					onclick={() => sendLogin(loginPart.id)}
				>
					{busy ? "Sending…" : "Send"}
				</button>
			{:else if !loginPart || !loginWaiting || loginSent}
				<button type="button" class="btn" disabled={busy} onclick={next}>
					{busy ? "Saving…" : last ? "Finish" : "Next"}
				</button>
			{/if}
		</div>
		{#if loginPart && loginWaiting && !loginSent}
			<button type="button" class="lnk" disabled={busy} onclick={() => skipLogin(loginPart.id)}>
				{loginPart.skip ?? "Not sure, Jacob can sort it out"}
			</button>
		{/if}
	</div>
{/if}

<style>
	.stage {
		display: grid;
		gap: 36px;
		animation: rise 0.6s var(--ease-out) both;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
	}

	.intro {
		display: grid;
		gap: 8px;
	}

	.question {
		display: grid;
		align-content: start;
		gap: 12px;
		min-width: 0;
	}

	h2 {
		font-size: 19px;
		line-height: 1.3;
		letter-spacing: -0.01em;
	}

	.other {
		justify-self: start;
		min-height: 32px;
		font-size: 15px;
		color: var(--mute);
		text-align: left;
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 4px;
	}

	.look {
		color: var(--link);
		text-decoration: underline;
	}

	.lnk {
		justify-self: start;
	}

	.btn:disabled,
	.lnk:disabled {
		opacity: 0.5;
	}

	@media (hover: hover) {
		.other:hover {
			color: var(--ink);
		}
	}
</style>
