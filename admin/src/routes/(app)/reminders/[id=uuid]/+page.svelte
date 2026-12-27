<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import EmailPreview from "#lib/components/EmailPreview.svelte";
	import { textLink } from "#lib/forms/messages.ts";
	import { dialable, formatPhone } from "#lib/phone.ts";
	import { formatMoment } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const name = $derived(data.contact?.name ?? data.client.name);
	const title = $derived(
		{
			remind: `Still waiting on ${name}?`,
			hand_over: `${name} hasn't answered`,
			approved: `Reminder for ${name}`,
			later: `Waiting on ${name}`,
			nothing: "Nothing to send"
		}[data.step]
	);
	const phone = $derived(data.contact?.phone);
	// A mailto address is no use in a text, so files are asked for in words
	const text = $derived(
		phone && data.message && !data.message.email.url?.startsWith("mailto:")
			? textLink(phone, data.message.email)
			: phone && `sms:${dialable(phone)}`
	);
</script>

<svelte:head><title>{title} | Pixel Mountain Admin</title></svelte:head>

{#snippet preview(message: NonNullable<typeof data.message>)}
	<EmailPreview to={message.to} subject={message.email.subject} html={message.preview} />
{/snippet}

<div class="top">
	<a class="lnk" href="/projects/{data.project.id}">{data.client.name}, {data.project.name}</a>
	<h1 class="h2">{title}</h1>
	{#if data.step === "nothing"}
		<p class="lede">
			{data.items.length ? "Reminders are off for this form." : "Everything it asked for is in."}
		</p>
	{:else if data.step === "later" && data.at}
		<p class="lede">You'll be asked again after {formatMoment(data.at)}, if it's still needed.</p>
	{:else if data.step === "approved"}
		<p class="lede">It goes out after 9 on the next weekday, unless they answer first.</p>
	{:else if data.step === "hand_over"}
		<p class="lede">
			{data.unsubscribed
				? "They've unsubscribed from reminders, so none will be emailed."
				: "They've had 2 reminders, so no more will go out."}
		</p>
	{/if}
</div>

{#if data.items.length}
	<section class="panel" aria-labelledby="items">
		<div class="panel-head">
			<h2 id="items" class="panel-title">Still to come</h2>
			<span class="mute">{data.items.length}</span>
		</div>
		<ul>
			{#each data.items as item (item.id)}
				<li>
					<span>{item.label}</span>
					<ActionForm action="?/received" button="I have it" done="Marked as received" line>
						<input type="hidden" name="item" value={item.id} />
						<span class="visually-hidden">{item.label}</span>
					</ActionForm>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if data.step === "remind"}
	<section class="panel" aria-labelledby="email">
		<div class="panel-head"><h2 id="email" class="panel-title">The reminder</h2></div>
		<div class="panel-body">
			{#if data.message}
				{@render preview(data.message)}
			{/if}
			{#if data.problem}
				<p>{data.problem}</p>
			{:else}
				<ActionForm
					action="?/send"
					button="Yes, send it"
					done={data.open ? "Reminder sent" : "It'll go out on the next weekday"}
				>
					{#if !data.open}
						<p class="mute">
							It's outside business hours, so this goes out after 9 on the next weekday.
						</p>
					{/if}
				</ActionForm>
			{/if}
			<div class="others">
				<ActionForm
					action="?/later"
					button="Ask me again later"
					done="You'll be asked again"
					line
				/>
				<ActionForm action="?/stop" button="Stop reminders" done="Reminders stopped" line />
			</div>
		</div>
	</section>
{:else if data.step === "approved"}
	{#if data.message}{@render preview(data.message)}{/if}
	<ActionForm action="?/undo" button="Don't send it" done="It won't be sent" line />
{:else if data.step === "hand_over"}
	<section class="panel" aria-labelledby="next">
		<div class="panel-head"><h2 id="next" class="panel-title">What's next?</h2></div>
		<div class="panel-body">
			{#if phone}
				<div class="others">
					<a class="btn" href={text}>Text them</a>
					<a class="btn btn--line" href="tel:{dialable(phone)}">Call {formatPhone(phone)}</a>
				</div>
			{:else}
				<p>
					There's no phone number for them.
					<a class="add" href="/clients/{data.client.id}">Add one</a>
				</p>
			{/if}
			<p class="mute">
				Or carry on with stand-ins. They stay on your list to approve or replace before launch.
			</p>
			<div class="others">
				<ActionForm action="?/standIn" button="Use stand-ins" done="Marked as stand-ins" line />
				<ActionForm
					action="?/later"
					button="Ask me again later"
					done="You'll be asked again"
					line
				/>
				<ActionForm action="?/stop" button="Stop asking me" done="Stopped" line />
			</div>
		</div>
	</section>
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

	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		font-size: 17px;
	}

	li :global(form) {
		flex: none;
		gap: 0;
	}

	.others {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}

	.others :global(form) {
		gap: 0;
	}

	.add {
		color: var(--link);
		text-decoration: underline;
	}
</style>
