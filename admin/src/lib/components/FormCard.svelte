<script lang="ts">
	import { toast } from "svelte-sonner";
	import { invite, reminder, textLink } from "#lib/forms/messages.ts";
	import { describeAnswer } from "#lib/forms/progress.ts";
	import { plainValues, visibleQuestions } from "#lib/forms/types.ts";
	import { formatMoment } from "#lib/projects.ts";
	import type { FormView } from "#lib/server/forms.ts";
	import ActionForm from "./ActionForm.svelte";
	import ConfirmDelete from "./ConfirmDelete.svelte";

	// One form: who it's for, how far they've got, and what they said
	let { form, website }: { form: FormView; website: boolean } = $props();

	const name = $derived(form.contact?.name ?? "Someone");
	const asked = $derived(visibleQuestions(form.questions, plainValues(form.answers)));
	const left = $derived(asked.filter((q) => !form.answers[q.id]).length);
	const answered = $derived(asked.length - left);
	const status = $derived.by(() => {
		if (form.status === "draft") return "Not sent yet";
		if (form.status === "done")
			return form.completed_at ? `Finished ${formatMoment(form.completed_at)}` : "Finished";
		if (form.status === "cancelled") return "Cancelled";
		if (form.expired) return "Link has run out";
		return answered ? `${answered} of ${asked.length} answered` : "Not started";
	});
	const text = $derived.by(() => {
		if (!form.link || !form.contact?.phone) return null;
		const message = { name, count: Math.max(1, left), url: form.link };
		return textLink(
			form.contact.phone,
			answered ? reminder(message) : invite({ ...message, website })
		);
	});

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
	<ul>
		{#each asked as question (question.id)}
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
	</ul>
	{#if form.status !== "done" && form.status !== "cancelled"}
		<div class="actions">
			{#if form.link}
				<button type="button" class="btn" onclick={copy}>Copy link</button>
				{#if text}<a class="btn btn--line" href={text}>Text it</a>{/if}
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
		{#if form.link && form.expires_at}
			<p class="mute until">The link works until {formatMoment(form.expires_at)}.</p>
		{/if}
	{/if}
</div>

<style>
	li {
		display: grid;
		gap: 2px;
	}

	.line,
	a:not(.btn) {
		font-size: 17px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	a:not(.btn) {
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

	.until {
		padding-bottom: 8px;
	}
</style>
