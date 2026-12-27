<script lang="ts">
	import { toast } from "svelte-sonner";
	import { invalidateAll } from "$app/navigation";
	import ActionForm from "#lib/components/ActionForm.svelte";
	import ConfirmDelete from "#lib/components/ConfirmDelete.svelte";
	import EditPanel from "#lib/components/EditPanel.svelte";
	import SiteFields from "#lib/components/SiteFields.svelte";
	import { formatMoment } from "#lib/projects.ts";
	import {
		BY_HAND,
		certificateDays,
		describeLength,
		formatMonth,
		isDown,
		LEVELS,
		problemsIn,
		siteState
	} from "#lib/sites.ts";
	import { TIME_ZONE } from "#lib/time.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const site = $derived(data.site);
	const check = $derived(data.check);
	const problems = $derived(problemsIn(check?.results ?? []));
	const others = $derived(check?.results.filter((r) => r.state !== "problem") ?? []);

	let running = $state(false);
	let failed = $state("");
	async function run() {
		running = true;
		failed = "";
		const reply = await fetch(`/sites/${site.id}/check`, { method: "POST" }).catch(() => null);
		if (reply?.ok) await invalidateAll();
		else
			failed =
				(await reply?.json().catch(() => null))?.problem ?? "That didn't work. Please try again.";
		running = false;
		if (!failed) toast.success("Security check finished");
	}

	const time = (iso: string) =>
		new Intl.DateTimeFormat("en-CA", {
			dateStyle: "medium",
			timeStyle: "short",
			timeZone: TIME_ZONE
		}).format(new Date(iso));
	const lasted = (from: string, to: string | null) =>
		to ? describeLength(Date.parse(to) - Date.parse(from)) : "Still down";
	const certificate = $derived.by(() => {
		if (!site.certificate_expires_at) return "";
		const days = certificateDays(site.certificate_expires_at, data.now);
		return days < 0 ? "Expired" : `${days} ${days === 1 ? "day" : "days"} left`;
	});
</script>

<svelte:head><title>{data.domain} | Pixel Mountain Admin</title></svelte:head>

{#snippet fact(label: string, value: string)}
	<div>
		<dt class="mute">{label}</dt>
		<dd class={{ mute: !value }}>{value || "Not known yet"}</dd>
	</div>
{/snippet}

<div class="top">
	<a class="lnk" href="/sites">Sites</a>
	<h1 class="h2">{data.domain}</h1>
</div>

<section aria-labelledby="status">
	<h2 id="status" class="visually-hidden">Status</h2>
	<dl>
		{@render fact("Status", siteState(site))}
		{#if site.active}
			{@render fact("Up in the last 30 days", data.uptime === null ? "" : `${data.uptime}%`)}
			{@render fact(
				data.speed ? `Speed on phones, ${formatMonth(data.speed.month, false)}` : "Speed on phones",
				data.speed ? `${data.speed.score} out of 100` : ""
			)}
			{@render fact("Certificate", certificate)}
		{/if}
	</dl>
	{#if isDown(site) && site.down_since}
		<p class="down">{site.problem}, since {time(site.down_since)}.</p>
	{/if}
	<a class="btn btn--line" href={site.url} target="_blank" rel="noreferrer">Open the site</a>
</section>

<div class="columns">
	<section class="panel" id="security" aria-labelledby="security-title">
		<div class="panel-head">
			<h2 id="security-title" class="panel-title">Security check</h2>
			{#if check}<span class="mute">{formatMoment(check.created_at)}</span>{/if}
		</div>
		<div class="panel-body">
			{#if !check}
				<p>A routine look at its packages, settings and email records. It changes nothing.</p>
			{:else if !problems.length}
				<p>It found nothing to fix.</p>
			{/if}
			<button
				type="button"
				class={["btn", check && "btn--line"]}
				disabled={running || !site.active}
				onclick={run}
			>
				{running ? "Checking…" : check ? "Run it again" : "Run it"}
			</button>
			<p role="alert" class="problem">{failed}</p>
		</div>
		{#if check}
			<ul>
				{#each problems as { id, label, level, detail, fix } (id)}
					<li>
						<p class="line">
							<span class="what">{label}</span>
							<span class={level === "high" ? "down" : "mute"}>{LEVELS[level]}</span>
						</p>
						<p>{detail}</p>
						<p class="mute">{fix}</p>
					</li>
				{/each}
				{#each others as result (result.id)}
					<li>
						<p class="line">
							<span class="what">{result.label}</span>
							<span class="mute">{result.state === "ok" ? "Fine" : "Not checked"}</span>
						</p>
						{#if result.state === "unknown"}<p class="mute">{result.detail}</p>{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<div class="stack">
		{#if check}
			<section class="panel" aria-labelledby="by-hand">
				<div class="panel-head">
					<h2 id="by-hand" class="panel-title">Check these yourself</h2>
				</div>
				<div class="panel-body">
					{#key check.id}
						<ActionForm action="?/by_hand" button="Save" line>
							<input type="hidden" name="check" value={check.id} />
							<fieldset>
								<legend class="visually-hidden">Done</legend>
								{#each Object.entries(BY_HAND) as [key, label] (key)}
									<label>
										<input
											type="checkbox"
											name="by_hand"
											value={key}
											checked={check.by_hand.some((k) => k === key)}
										/>
										<span>{label}</span>
									</label>
								{/each}
							</fieldset>
						</ActionForm>
					{/key}
				</div>
			</section>
		{/if}
		<section class="panel" aria-labelledby="outages">
			<div class="panel-head"><h2 id="outages" class="panel-title">Outages</h2></div>
			<ul>
				{#each data.outages as { id, started_at, ended_at, problem } (id)}
					<li>
						<p class="line">
							<time datetime={started_at}>{time(started_at)}</time>
							<span class={ended_at ? "mute" : "down"}>{lasted(started_at, ended_at)}</span>
						</p>
						<p class="mute">{problem}</p>
					</li>
				{:else}
					<li class="mute">None so far.</li>
				{/each}
			</ul>
		</section>
		<section class="panel" aria-labelledby="details">
			<div class="panel-head"><h2 id="details" class="panel-title">Details</h2></div>
			<div class="panel-body">
				<EditPanel action="?/details" label="Edit details">
					{#snippet view()}
						<dl class="details">
							<div>
								<dt class="mute">Client</dt>
								<dd>
									{#if site.client}
										<a href="/clients/{site.client.id}">{site.client.name}</a>
									{:else}Yours{/if}
								</dd>
							</div>
							<div>
								<dt class="mute">Repository</dt>
								<dd>{site.repo || "Not added"}</dd>
							</div>
							<div>
								<dt class="mute">Monthly report</dt>
								<dd>
									{!site.send_reports
										? "No"
										: site.client
											? "Written in the first days of each month, for you to check"
											: "Add a client to send it to"}
								</dd>
							</div>
						</dl>
					{/snippet}
					{#snippet fields()}
						<SiteFields part="about" clients={data.clients} {...site} />
						<SiteFields part="more" clients={data.clients} {...site} />
					{/snippet}
				</EditPanel>
			</div>
		</section>
	</div>
</div>

<div class="end">
	<ActionForm
		action="?/active"
		button={site.active ? "Pause checks" : "Start checks again"}
		done={site.active ? "Checks paused" : "Checks started"}
		line
	>
		<input type="hidden" name="active" value={site.active ? "no" : "yes"} />
	</ActionForm>
	<ConfirmDelete
		action="?/remove"
		title="Remove {data.domain}?"
		description="This also deletes its history, and any monthly reports clients have been sent will stop opening. The website itself isn't touched."
		button="Remove site"
		done="Site removed"
		label="Remove site"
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

	.details {
		display: grid;
		overflow-wrap: anywhere;
	}

	.details a {
		color: var(--link);
	}

	.down {
		font-weight: 600;
	}

	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 20px;
	}

	.what {
		font-weight: 500;
	}

	label {
		display: flex;
		align-items: start;
		gap: 14px;
		padding: 12px 0;
		cursor: pointer;
	}

	input[type="checkbox"] {
		flex: none;
		width: 22px;
		height: 22px;
		margin-top: 1px;
		accent-color: var(--brand);
	}

	.end {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
	}

	.end :global(form) {
		gap: 0;
	}

	.problem:empty {
		display: none;
	}

	.btn:disabled {
		opacity: 0.6;
	}
</style>
