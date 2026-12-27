<script lang="ts">
	import { toast } from "svelte-sonner";
	import { describeFailed } from "#lib/email-problems.ts";
	import { emailPreview } from "#lib/forms/email-html.ts";
	import { textLink, type OutgoingEmail } from "#lib/forms/messages.ts";
	import { describeAnswer, isByEmail } from "#lib/forms/progress.ts";
	import { plainValues, visibleQuestions } from "#lib/forms/types.ts";
	import { formatMoment } from "#lib/projects.ts";
	import type { FormView } from "#lib/server/forms.ts";
	import { isOff } from "#lib/unsubscribe.ts";
	import ActionForm from "./ActionForm.svelte";
	import ConfirmDelete from "./ConfirmDelete.svelte";
	import EmailPreview from "./EmailPreview.svelte";

	// One form: who it's for, how far they've got, and what they said
	interface Props {
		form: FormView & { email: OutgoingEmail | null };
		clientId: string;
		// Why emails can't be sent from here, if they can't
		emailProblem: string | null;
	}

	let { form, clientId, emailProblem }: Props = $props();
	// The email's words while he's changing them
	let draft = $state<{ subject: string; body: string } | null>(null);
	// What the preview shows, which catches up when he leaves a field
	let previewed = $state({ subject: "", body: "" });

	function write({ subject, body }: OutgoingEmail) {
		draft = { subject, body };
		previewed = { subject, body };
	}

	const name = $derived(form.contact?.name ?? "Someone");
	const asked = $derived(visibleQuestions(form.questions, plainValues(form.answers)));
	const done = $derived(asked.filter((q) => form.answers[q.id]));
	const left = $derived(asked.filter((q) => !form.answers[q.id]));
	const status = $derived.by(() => {
		if (form.status === "draft") return "Not sent yet";
		if (form.status === "done")
			return form.completed_at ? `Finished ${formatMoment(form.completed_at)}` : "Finished";
		if (form.status === "cancelled") return "Cancelled";
		if (form.expired) return "Link has run out";
		return done.length ? `${done.length} of ${asked.length} answered` : "Not started";
	});
	const off = $derived(form.contact?.unsubscribed ?? []);
	const failed = $derived(describeFailed(form.contact?.email_failed ?? null, name));
	const text = $derived(
		form.email && form.contact?.phone ? textLink(form.contact.phone, form.email) : null
	);
	// Only matter while something's still to come
	const reminding = $derived(
		form.reminders &&
			(form.status === "done" ? Object.values(form.answers).some(isByEmail) : !!form.link)
	);

	async function copy() {
		try {
			await navigator.clipboard.writeText(form.link!);
			toast.success("Link copied");
		} catch {
			toast.error("Your browser didn't allow copying. Try again.");
		}
	}
</script>

<div class="panel">
	<div class="panel-head">
		<h3 class="panel-title">{name}</h3>
		<span class="mute">{status}</span>
	</div>
	{#if done.length}<ul>
			{#each done as question (question.id)}
				<li>
					<span class="mute">{question.ask}</span>
					{#each describeAnswer(question, form.answers[question.id]) as line, i (i)}
						<!-- Checked when it was saved, so it can only be a web address -->
						{#if question.type === "link" && /^https?:\/\//.test(line)}
							<a href={line} target="_blank" rel="noopener noreferrer">{line}</a>
						{:else}
							<span class={["line", { mute: form.answers[question.id]?.skipped !== false }]}>
								{line}
							</span>
						{/if}
					{/each}
				</li>
			{/each}
		</ul>{/if}
	{#if form.status !== "done" && form.status !== "cancelled"}
		<div class="actions">
			{#if form.link}
				<button type="button" class="btn" onclick={copy}>Copy link</button>
				{#if text}<a class="btn btn--line" href={text}>Text it</a>{/if}
				<!-- The same questions, for him to tap in while they talk -->
				<a class="btn btn--line" href={form.link} target="_blank" rel="noopener">
					Answer on a call
				</a>
				{#if form.email && !draft && !isOff(off, "questions")}
					<button type="button" class="btn btn--line" onclick={() => write(form.email!)}>
						{form.emailed_at ? "Email it again" : "Email it"}
					</button>
				{/if}
			{:else if form.status === "draft" || form.expired}
				<ActionForm
					action="?/openForm"
					button={form.expired ? "Turn the link back on" : "Make the link"}
					done="Link ready"
				>
					<input type="hidden" name="form" value={form.id} />
				</ActionForm>
			{:else}
				<p>This link can't be shown again. Cancel it to make a new one.</p>
			{/if}
			<ConfirmDelete
				action="?/cancelForm"
				title="Cancel this form?"
				description="The link stops working straight away. Any answers so far are kept."
				button="Cancel the form"
				done="Cancelled"
				name="form"
				value={form.id}
				label="Cancel form"
				about="for {name}"
			/>
		</div>
		{#if form.link && isOff(off, "questions")}
			<p class="until">{name} has unsubscribed from new questions, so this can't be emailed.</p>
		{:else if form.email && draft}
			<div class="emailing">
				{#if !form.contact?.email}
					<p>
						{name} has no email address.
						<a class="inline" href="/clients/{clientId}">Add one</a>
					</p>
				{:else if failed}
					<p>{failed}</p>
				{:else}
					{#if emailProblem}
						<p>{emailProblem}</p>
					{:else}
						<ActionForm
							action="?/emailForm"
							button="Send email"
							done="Email sent"
							onsaved={() => (draft = null)}
						>
							<input type="hidden" name="form" value={form.id} />
							<div class="field">
								<label for="subject-{form.id}">Subject</label>
								<input
									id="subject-{form.id}"
									name="subject"
									maxlength="200"
									autocomplete="off"
									required
									bind:value={draft.subject}
									onchange={() => (previewed = { ...draft! })}
								/>
							</div>
							<div class="field">
								<label for="body-{form.id}">Message</label>
								<textarea
									id="body-{form.id}"
									name="body"
									rows="6"
									maxlength="2000"
									required
									bind:value={draft.body}
									onchange={() => (previewed = { ...draft! })}></textarea>
							</div>
							<p class="mute">
								{isOff(off, "reminders")
									? `${name} has unsubscribed from reminders, so none will go out.`
									: "You'll be asked before any reminder goes out."}
							</p>
						</ActionForm>
					{/if}
					<!-- Under the button, so catching up never moves it -->
					<EmailPreview
						to={form.contact.email}
						subject={previewed.subject}
						html={emailPreview({ ...form.email, ...previewed })}
					/>
				{/if}
				<button type="button" class="lnk" onclick={() => (draft = null)}>Don't email it</button>
			</div>
		{/if}
		{#if form.link && form.expires_at}
			<p class="mute until">
				{#if form.emailed_at}Emailed {formatMoment(form.emailed_at)}.{/if}
				The link works until {formatMoment(form.expires_at)}.
			</p>
		{/if}
	{/if}
	{#if left.length}
		<details class="left">
			<summary class="lnk">
				{left.length === 1 ? "1 question" : `${left.length} questions`} not answered
			</summary>
			<ol>
				{#each left as { id, ask } (id)}<li>{ask}</li>{/each}
			</ol>
		</details>
	{/if}
	{#if reminding}
		<div class="actions">
			<p>
				{isOff(off, "reminders")
					? `${name} has unsubscribed from reminders. You'll be told if they don't answer.`
					: "Reminders are on. You'll be asked before each one."}
			</p>
			<ActionForm action="?/stopReminders" button="Stop reminders" done="Reminders stopped" line>
				<input type="hidden" name="form" value={form.id} />
			</ActionForm>
		</div>
	{/if}
</div>

<style>
	li {
		display: grid;
		gap: 2px;
	}

	.line,
	li a {
		font-size: 17px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	li a,
	.inline {
		color: var(--link);
		text-decoration: underline;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
		padding: 16px 0 8px;
		border-top: 1px solid var(--line);
	}

	.emailing > :global(form) {
		width: 100%;
		max-width: 640px;
	}

	.emailing {
		display: grid;
		justify-items: start;
		gap: 16px;
		padding: 16px 0;
	}

	.left {
		padding-bottom: 8px;
	}

	.until {
		padding-bottom: 8px;
	}
</style>
