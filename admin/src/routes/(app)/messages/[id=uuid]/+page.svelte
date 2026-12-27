<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import ComposeEmail from "#lib/components/ComposeEmail.svelte";
	import EmailPreview from "#lib/components/EmailPreview.svelte";
	import { emailPreview } from "#lib/forms/email-html.ts";
	import { textLink } from "#lib/forms/messages.ts";
	import { formatMoment } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const phone = $derived(data.contact?.phone);
	const after = $derived(
		data.kind === "check_in"
			? "You'll be asked again in 2 weeks, unless they're in touch first."
			: data.kind === "report"
				? "You'll get another one next month."
				: "You won't be asked about this one again."
	);
</script>

<svelte:head><title>{data.title} | Pixel Mountain Admin</title></svelte:head>

<div class="top">
	{#if data.project}
		<a class="lnk" href="/projects/{data.project.id}">{data.client.name}, {data.project.name}</a>
	{:else}
		<a class="lnk" href="/clients/{data.client.id}">{data.client.name}</a>
	{/if}
	<h1 class="h2">{data.title}</h1>
	{#if data.status === "sent" && data.done_at}
		<p class="lede">Sent {formatMoment(data.done_at)}.</p>
	{:else if data.status === "skipped"}
		<p class="lede">Skipped. {after}</p>
	{:else if data.status === "approved"}
		<p class="lede">It goes out after 9 on the next weekday, unless they're in touch first.</p>
	{/if}
</div>

{#if data.status === "draft" && data.email}
	<section class="panel" aria-labelledby="email">
		<div class="panel-head"><h2 id="email" class="panel-title">The email</h2></div>
		<div class="panel-body">
			{#if data.problem}
				<p>{data.problem}</p>
				<p class="words">{data.email.body}</p>
			{:else if data.contact?.email}
				<ComposeEmail
					action="?/send"
					done={data.open ? "Email sent" : "It'll go out on the next weekday"}
					to={data.contact.email}
					words={data.email}
					html={(words) => emailPreview({ ...data.email!, ...words })}
				>
					{#if data.kind === "report"}
						<p class="mute">
							Did you change anything on the site last month? Add a line about it.
							{#if !data.secure}
								The security check isn't mentioned, because there wasn't one last month, or it found
								something serious to fix.
							{/if}
						</p>
					{/if}
					{#if !data.open}
						<p class="mute">
							It's outside business hours, so this goes out after 9 on the next weekday.
						</p>
					{/if}
				</ComposeEmail>
			{/if}
			{#if data.kind === "report" && data.email.url}
				<a class="lnk" href={data.email.url} target="_blank">See the report they'll open</a>
			{/if}
		</div>
	</section>
	<section class="panel" aria-labelledby="instead">
		<div class="panel-head"><h2 id="instead" class="panel-title">Not by email</h2></div>
		<div class="panel-body">
			<p class="mute">Skip it, and {after[0].toLowerCase()}{after.slice(1)}</p>
			<div class="others">
				{#if phone}
					<a class="btn btn--line" href={textLink(phone, data.email)}>Text it</a>
					<ActionForm action="?/texted" button="I've been in touch" done="Recorded" line />
				{/if}
				<ActionForm action="?/skip" button="Skip it" done="Skipped" line />
			</div>
		</div>
	</section>
{:else if data.preview && data.email && data.contact?.email}
	<EmailPreview to={data.contact.email} subject={data.email.subject} html={data.preview} />
	{#if data.status === "approved"}
		<ActionForm action="?/undo" button="Don't send it yet" done="It won't be sent" line />
	{/if}
{/if}

<style>
	.top {
		display: grid;
		justify-items: start;
		gap: 16px;
		overflow-wrap: anywhere;
	}

	.panel {
		max-width: 720px;
	}

	.words {
		white-space: pre-wrap;
	}

	.others {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}

	.others :global(form) {
		gap: 0;
	}
</style>
