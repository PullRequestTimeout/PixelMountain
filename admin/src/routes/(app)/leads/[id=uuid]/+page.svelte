<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import BasisFields from "#lib/components/BasisFields.svelte";
	import ConfirmDelete from "#lib/components/ConfirmDelete.svelte";
	import CopyEmail from "#lib/components/CopyEmail.svelte";
	import DateField from "#lib/components/DateField.svelte";
	import EditPanel from "#lib/components/EditPanel.svelte";
	import SelectField from "#lib/components/SelectField.svelte";
	import { BASES, basisEnds, isOpenLead, LEAD_STAGES, wordsProblem } from "#lib/leads.ts";
	import { dialable, formatPhone } from "#lib/phone.ts";
	import { describeDays, daysUntil, formatDay, formatMoment } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const lead = $derived(data.lead);
	let writing = $state(false);

	const ends = $derived(basisEnds(lead));
	const follow = $derived(
		lead.follow_up_on &&
			`${formatDay(lead.follow_up_on)} (${describeDays(daysUntil(lead.follow_up_on, data.now)).toLowerCase()})`
	);
</script>

<svelte:head><title>{data.title} | Pixel Mountain Admin</title></svelte:head>

{#snippet fact(label: string, value: string)}
	<div>
		<dt class="mute">{label}</dt>
		<dd class={{ mute: !value }}>{value || "Not set"}</dd>
	</div>
{/snippet}

<div class="top">
	<a class="lnk" href="/leads">Leads</a>
	<h1 class="h2">{data.title}</h1>
</div>

<section aria-labelledby="status">
	<h2 id="status" class="visually-hidden">Status</h2>
	<EditPanel action="?/status" label="Change">
		{#snippet view()}
			<dl>
				{@render fact("Stage", LEAD_STAGES[lead.stage])}
				{#if isOpenLead(lead)}{@render fact("Follow up", follow || "")}{/if}
				{#if lead.last_reply_at}
					{@render fact("Last heard from", formatMoment(lead.last_reply_at))}
				{/if}
			</dl>
		{/snippet}
		{#snippet fields()}
			<div class="row">
				<SelectField
					id="stage"
					name="stage"
					label="Stage"
					options={LEAD_STAGES}
					value={lead.stage}
				/>
				<DateField
					id="follow"
					name="follow_up_on"
					label="Follow up"
					value={lead.follow_up_on ?? ""}
					quick
				/>
			</div>
		{/snippet}
	</EditPanel>
	{#if lead.client_id}
		<a class="btn btn--line" href="/clients/{lead.client_id}">Open their client page</a>
	{:else if isOpenLead(lead)}
		<a class="btn btn--line" href="/clients/new?lead={lead.id}">Make them a client</a>
	{/if}
</section>

<div class="columns">
	<div class="stack">
		{#if lead.message}
			<section class="panel" aria-labelledby="message">
				<div class="panel-head"><h2 id="message" class="panel-title">What they wrote</h2></div>
				<p class="panel-empty text">{lead.message}</p>
			</section>
		{/if}
		<section class="panel" aria-labelledby="emails">
			<div class="panel-head">
				<h2 id="emails" class="panel-title">Emails</h2>
				<span class="mute">{data.sent.length ? `${data.sent.length} sent` : ""}</span>
			</div>
			<div class="panel-body">
				{#if data.problem}
					<p>{data.problem}</p>
				{:else if writing && lead.email}
					<CopyEmail
						action="?/sent"
						to={lead.email}
						words={data.words}
						text={({ body }) => `${body.trim()}${data.ending}`}
						check={(words) => wordsProblem(lead, words)}
						onsaved={() => (writing = false)}
					>
						{#snippet extra()}
							<button type="button" class="lnk" onclick={() => (writing = false)}>Cancel</button>
						{/snippet}
					</CopyEmail>
				{:else}
					<button type="button" class="btn" onclick={() => (writing = true)}>
						{data.sent.length ? "Follow up by email" : "Write an email"}
					</button>
				{/if}
			</div>
			{#if data.sent.length}
				{#if isOpenLead(lead) && lead.stage !== "talking"}
					<p class="panel-empty mute">
						Replies in Gmail don't show up here. When they answer, change the stage to Talking.
					</p>
				{/if}
				<ul>
					{#each data.sent as { id, subject, body, done_at } (id)}
						<li>
							<details>
								<summary>
									<span>{subject}</span>
									<time class="mute" datetime={done_at}>{formatMoment(done_at)}</time>
								</summary>
								<p class="text">{body}</p>
							</details>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<div class="stack">
		<section class="panel" aria-labelledby="details">
			<div class="panel-head"><h2 id="details" class="panel-title">Details</h2></div>
			<div class="panel-body">
				<EditPanel action="?/details" label="Edit details">
					{#snippet view()}
						<div>
							<p class="name">{lead.name}</p>
							{#if lead.email}<a class="reach" href="mailto:{lead.email}">{lead.email}</a>{/if}
							{#if lead.phone}
								<a class="reach" href="tel:{dialable(lead.phone)}">{formatPhone(lead.phone)}</a>
							{/if}
							{#if data.blocked}<p>They can't be emailed: they've unsubscribed.</p>{/if}
						</div>
					{/snippet}
					{#snippet fields()}
						<div class="field">
							<label for="name">Their name</label>
							<input
								id="name"
								name="name"
								value={lead.name}
								maxlength="200"
								autocomplete="off"
								required
							/>
						</div>
						<div class="field">
							<label for="business">Business</label>
							<input
								id="business"
								name="business"
								value={lead.business}
								maxlength="200"
								autocomplete="off"
							/>
						</div>
						<div class="field">
							<label for="email">Email</label>
							<input
								id="email"
								name="email"
								type="email"
								value={lead.email ?? ""}
								maxlength="320"
								autocomplete="off"
							/>
						</div>
						<div class="field">
							<label for="phone">Phone</label>
							<input
								id="phone"
								name="phone"
								type="tel"
								value={lead.phone ?? ""}
								onchange={(e) => (e.currentTarget.value = formatPhone(e.currentTarget.value))}
								maxlength="40"
								autocomplete="off"
							/>
						</div>
					{/snippet}
				</EditPanel>
			</div>
		</section>
		<section class="panel" aria-labelledby="why">
			<div class="panel-head">
				<h2 id="why" class="panel-title">Why you can email them</h2>
			</div>
			<div class="panel-body">
				<EditPanel action="?/why" label="Change the reason">
					{#snippet view()}
						<div>
							<p>{BASES[lead.basis]}</p>
							{#if lead.basis === "referral"}
								<p class="mute">{lead.referrer || "Add who it was"}</p>
							{:else if lead.found}
								<p class="mute found">{lead.found}</p>
							{/if}
							{#if ends}<p class="mute">Counts until {formatDay(ends)}</p>{/if}
						</div>
					{/snippet}
					{#snippet fields()}
						<BasisFields
							basis={lead.basis}
							on={lead.basis_on}
							found={lead.found}
							referrer={lead.referrer}
						/>
					{/snippet}
				</EditPanel>
			</div>
		</section>
		<section class="panel" aria-labelledby="notes-title">
			<div class="panel-head"><h2 id="notes-title" class="panel-title">Private notes</h2></div>
			<div class="panel-body">
				<ActionForm action="?/notes" button="Save">
					<div class="field">
						<label for="notes">Only you can see these</label>
						<textarea id="notes" name="notes" value={lead.notes} maxlength="20000"></textarea>
					</div>
				</ActionForm>
			</div>
		</section>
	</div>
</div>

<div>
	<ConfirmDelete
		action="?/remove"
		title="Delete {data.title}?"
		description={data.sent.length
			? "This also deletes the emails you've sent them. You won't be able to email this address from here again."
			: "This can't be undone."}
		button="Delete lead"
		done="Lead deleted"
		label="Delete lead"
	/>
</div>

<style>
	.top {
		display: grid;
		justify-items: start;
		gap: 16px;
		overflow-wrap: anywhere;
	}

	section:not(.panel) {
		display: grid;
		justify-items: start;
		gap: 16px;
	}

	section:not(.panel) > :global(div) {
		width: 100%;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 48px;
	}

	dt {
		font-size: 15px;
	}

	dd {
		font-size: 18px;
	}

	.row {
		display: grid;
		gap: 20px;
		max-width: 640px;
	}

	@media (min-width: 720px) {
		.row {
			grid-template-columns: 1fr 1fr;
		}
	}

	.name {
		font-size: 18px;
		font-weight: 500;
	}

	.reach {
		display: flex;
		align-items: center;
		width: fit-content;
		min-height: 32px;
		color: var(--link);
		overflow-wrap: anywhere;
	}

	.found {
		overflow-wrap: anywhere;
	}

	.text {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	summary {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 20px;
		font-weight: 500;
	}

	summary time {
		font-weight: 400;
	}

	details .text {
		margin-top: 8px;
	}
</style>
