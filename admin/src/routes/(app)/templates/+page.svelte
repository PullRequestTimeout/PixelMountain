<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import EditPanel from "#lib/components/EditPanel.svelte";
	import { BLANKS } from "#lib/templates.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const groups = $derived([
		{
			title: "To clients",
			templates: data.templates.filter((t) => !t.key.startsWith("outreach"))
		},
		{ title: "To leads", templates: data.templates.filter((t) => t.key.startsWith("outreach")) }
	]);
</script>

<svelte:head><title>Email templates | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Email templates</h1>

<section class="panel" aria-labelledby="blanks">
	<div class="panel-head"><h2 id="blanks" class="panel-title">What gets filled in</h2></div>
	<div class="panel-body">
		<dl>
			{#each Object.entries(BLANKS) as [key, about] (key)}
				<div>
					<dt>{`{${key}}`}</dt>
					<dd class="mute">{about}</dd>
				</div>
			{/each}
		</dl>
		<p class="mute">
			Put anything you want to write yourself each time in [square brackets]. It has to be replaced
			before the email can be sent.
		</p>
	</div>
</section>

{#each groups as { title, templates } (title)}
	<section class="group" aria-label={title}>
		<h2 class="title">{title}</h2>
		<div class="columns">
			{#each templates as { key, label, about, subject, body, changed } (key)}
				<section class="panel" aria-labelledby={key}>
					<div class="panel-head"><h3 id={key} class="panel-title">{label}</h3></div>
					<div class="panel-body">
						<p class="mute">{about}</p>
						<EditPanel action="?/save" label="Change the wording">
							{#snippet view()}
								<div>
									<p class="subject">{subject}</p>
									<p class="body">{body}</p>
								</div>
							{/snippet}
							{#snippet fields()}
								<input type="hidden" name="key" value={key} />
								<div class="field">
									<label for="subject-{key}">Subject</label>
									<input
										id="subject-{key}"
										name="subject"
										value={subject}
										maxlength="200"
										autocomplete="off"
										required
									/>
								</div>
								<div class="field">
									<label for="body-{key}">Message</label>
									<textarea id="body-{key}" name="body" value={body} maxlength="2000" required
									></textarea>
								</div>
							{/snippet}
						</EditPanel>
						{#if changed}
							<ActionForm action="?/reset" button="Go back to the original" done="Reset" line>
								<input type="hidden" name="key" value={key} />
							</ActionForm>
						{/if}
					</div>
				</section>
			{/each}
		</div>
	</section>
{/each}

<style>
	.group {
		display: grid;
		gap: 16px;
		margin-top: 16px;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 40px;
	}

	dt,
	.subject {
		font-weight: 600;
	}

	.body {
		margin-top: 8px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
