<script lang="ts">
	import { isOpenLead, LEAD_STAGES, leadTitle, type LeadStage } from "#lib/leads.ts";
	import { formatMoment, formatShortDay, isOverdue, daysUntil } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	type Lead = (typeof data.leads)[number];

	const LATER = "9999";
	const byFollowUp = (a: Lead, b: Lead) =>
		(a.follow_up_on ?? LATER).localeCompare(b.follow_up_on ?? LATER);
	const groups = $derived(
		(["new", "talking", "contacted"] satisfies LeadStage[])
			.map((stage) => ({
				stage,
				leads: data.leads.filter((l) => l.stage === stage).toSorted(byFollowUp)
			}))
			.filter((g) => g.leads.length)
	);
	const closed = $derived(data.leads.filter((l) => !isOpenLead(l)));

	const isDue = (lead: Lead) =>
		isOpenLead(lead) && !!lead.follow_up_on && daysUntil(lead.follow_up_on, data.now) <= 0;
	function note(lead: Lead) {
		if (!isOpenLead(lead)) return LEAD_STAGES[lead.stage];
		if (lead.follow_up_on)
			return `Follow up ${isOverdue(lead.follow_up_on, data.now) || isDue(lead) ? "now" : formatShortDay(lead.follow_up_on)}`;
		return lead.last_reply_at
			? `Wrote ${formatMoment(lead.last_reply_at)}`
			: `Added ${formatMoment(lead.created_at)}`;
	}
</script>

<svelte:head><title>Leads | Pixel Mountain Admin</title></svelte:head>

<div class="top">
	<h1 class="h2">Leads</h1>
	<a class="btn" href="/leads/new">Add lead</a>
</div>

{#snippet rows(leads: Lead[])}
	<ul>
		{#each leads as lead (lead.id)}
			<li>
				<a href="/leads/{lead.id}">
					<span class="name">{leadTitle(lead)}</span>
					<span class={isDue(lead) ? "due" : "mute"}>{note(lead)}</span>
					{#if lead.business}<span class="mute who">{lead.name}</span>{/if}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#if !data.leads.length}
	<p class="lede mute">No leads yet. Anyone who uses your contact form shows up here.</p>
{/if}
{#each groups as { stage, leads } (stage)}
	<section class="panel" aria-labelledby={stage}>
		<div class="panel-head">
			<h2 id={stage} class="panel-title">{LEAD_STAGES[stage]}</h2>
			<span class="mute">{leads.length}</span>
		</div>
		{@render rows(leads)}
	</section>
{/each}
{#if closed.length}
	<details class="panel">
		<summary class="panel-head">
			<span class="panel-title">Finished</span><span class="mute">{closed.length}</span>
		</summary>
		{@render rows(closed)}
	</details>
{/if}

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
	}

	li a {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 20px;
	}

	.name {
		font-size: 18px;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.who {
		width: 100%;
	}

	.due {
		font-weight: 600;
	}

	@media (hover: hover) {
		a:hover .name {
			color: var(--link);
		}
	}
</style>
