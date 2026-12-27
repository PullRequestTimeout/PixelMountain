<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import DomainPanel from "#lib/components/DomainPanel.svelte";
	import DateField from "#lib/components/DateField.svelte";
	import FollowUpForm from "#lib/components/FollowUpForm.svelte";
	import FormCard from "#lib/components/FormCard.svelte";
	import ItemGroup from "#lib/components/ItemGroup.svelte";
	import { formatPhone } from "#lib/phone.ts";
	import EditPanel from "#lib/components/EditPanel.svelte";
	import SelectField from "#lib/components/SelectField.svelte";
	import {
		BUSINESSES,
		describeActivity,
		formatDay,
		formatMoment,
		isLaunched,
		keysOf,
		PACKAGES,
		prioritiesFor,
		PRIORITIES,
		STAGES,
		WAITING
	} from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const project = $derived(data.project);

	const priorities = $derived(prioritiesFor(project));
	const groups = $derived(
		keysOf(PRIORITIES).map((priority) => ({
			priority,
			items: project.items.filter((i) => i.priority === priority)
		}))
	);

	const details = [
		{ id: "name", label: "Business name", type: "text" },
		{ id: "phone", label: "Phone", type: "tel" },
		{ id: "email", label: "Email", type: "text" },
		{ id: "address", label: "Address", type: "text" },
		{ id: "hours", label: "Hours", type: "text" }
	];

	function shown(id: string) {
		const value = project.known.details?.[id] ?? "";
		return id === "phone" ? formatPhone(value) : value;
	}

	const RECENT = 5;
	let showAll = $state(false);
	const activity = $derived(showAll ? data.activity : data.activity.slice(0, RECENT));
</script>

{#snippet fact(label: string, value: string)}
	<div>
		<dt class="mute">{label}</dt>
		<dd class={{ mute: ["Not known", "Not set", "None"].includes(value) }}>{value}</dd>
	</div>
{/snippet}

<svelte:head>
	<title>{project.name}, {project.client.name} | Pixel Mountain Admin</title>
</svelte:head>

<div class="top">
	<a class="lnk" href="/clients/{project.client.id}">{project.client.name}</a>
	<h1 class="h2">{project.name}</h1>
</div>

<section aria-labelledby="details">
	<h2 id="details" class="visually-hidden">Details</h2>
	<EditPanel action="?/details" label="Edit details">
		{#snippet view()}
			<dl class="facts">
				{@render fact("Stage", STAGES[project.stage])}
				{@render fact("Package", PACKAGES[project.package as keyof typeof PACKAGES] ?? "None")}
				{@render fact(
					isLaunched(project) ? "Launched" : "Launch date",
					project.launch_on ? formatDay(project.launch_on) : "Not set"
				)}
			</dl>
		{/snippet}
		{#snippet fields()}
			<div class="row">
				<div class="field">
					<label for="project">Project name</label>
					<input
						id="project"
						name="name"
						value={project.name}
						maxlength="200"
						autocomplete="off"
						required
					/>
				</div>
				<SelectField id="stage" name="stage" label="Stage" options={STAGES} value={project.stage} />
				<SelectField
					id="package"
					name="package"
					label="Package"
					options={PACKAGES}
					value={project.package ?? ""}
					blank="None"
				/>
				<DateField
					id="launch"
					name="launch_on"
					label="Launch date"
					value={project.launch_on ?? ""}
				/>
			</div>
		{/snippet}
	</EditPanel>
</section>

<section aria-labelledby="needed">
	<h2 id="needed" class="title">What's needed</h2>
	{#if !project.items.length}<p class="mute">Nothing on the list.</p>{/if}
	{#key project.id}
		{#each groups as { priority, items } (priority)}
			{#if items.length}
				<ItemGroup title={priorities[priority]} {items} />
			{/if}
		{/each}
	{/key}
	<details>
		<summary class="lnk add">Add something</summary>
		{#if data.suggestions.length}
			<div class="suggested">
				<ActionForm action="?/addSuggested" button="Add these" done="Added" line reset>
					<fieldset>
						<legend>Things websites often need</legend>
						{#each data.suggestions as { name, label } (name)}
							<label><input type="checkbox" name="suggestion" value={name} />{label}</label>
						{/each}
					</fieldset>
				</ActionForm>
			</div>
		{/if}
		<ActionForm action="?/addItem" button="Add" done="Added" reset>
			<div class="row">
				<div class="field wide">
					<label for="label">What's needed</label>
					<input id="label" name="label" maxlength="200" autocomplete="off" required />
				</div>
				<SelectField
					id="priority"
					name="priority"
					label="Priority"
					options={priorities}
					value="launch"
				/>
				<SelectField
					id="waiting"
					name="waiting_on"
					label="Waiting on"
					options={WAITING}
					value="client"
				/>
				<DateField id="due" name="due_on" label="Due date, if it has one" quick />
			</div>
		</ActionForm>
	</details>
</section>

{#if data.forms.length || data.toAsk || data.added.length}
	<section aria-labelledby="forms">
		<div>
			<h2 id="forms" class="title">Client forms</h2>
			{#if data.local}
				<p class="mute">
					Links made here only work on this computer. Make client links on the live admin.
				</p>
			{/if}
		</div>
		{#if !project.client.contacts.length}
			{#if data.toAsk || data.added.length}
				<p>
					<a class="lnk" href="/clients/{project.client.id}">Add a contact</a> to send this client a form.
				</p>
			{/if}
		{:else}
			{#if data.toAsk}
				<ActionForm action="?/createForm" button="Make a form link" done="Link ready">
					<p>
						Asks {data.toAsk === 1 ? "1 question" : `${data.toAsk} questions`}: everything on the
						first form that's still needed from the client.
					</p>
					<div class="row">
						<SelectField
							id="contact"
							name="contact"
							label="Who it's for"
							options={Object.fromEntries(project.client.contacts.map((c) => [c.id, c.name]))}
							value={project.client.contacts[0].id}
						/>
					</div>
				</ActionForm>
			{/if}
			{#if data.added.length}
				<FollowUpForm
					items={data.added}
					contacts={project.client.contacts}
					logins={data.canAskLogins}
				/>
			{/if}
		{/if}
		{#each data.forms as form (form.id)}<FormCard
				{form}
				clientId={project.client.id}
				emailProblem={data.emailProblem}
			/>{/each}
	</section>
{/if}

{#if data.logins.length}
	<section aria-labelledby="logins">
		<div>
			<h2 id="logins" class="title">Logins</h2>
			<p class="mute">{data.logins.map((l) => l.label).join(", ")}</p>
		</div>
		<a class="btn btn--line download" href="/vault">Open the vault</a>
	</section>
{/if}

{#if data.website}
	<DomainPanel domain={project.known.domain} />
	<section aria-labelledby="brief">
		<div>
			<h2 id="brief" class="title">Build brief</h2>
			<p class="mute">
				What they've told you, links to their files and what's still missing, in one Markdown file.
				Your private notes aren't in it.
			</p>
		</div>
		<!-- A full page load, so if the sign-in has run out it shows that instead of saving it as the file -->
		<a class="btn btn--line download" href="/projects/{project.id}/brief" data-sveltekit-reload>
			Download the brief
		</a>
	</section>
{/if}

<div class="columns">
	<section aria-labelledby="known">
		<div>
			<h2 id="known" class="title">What we already know</h2>
			<p class="mute">Fills in the client's form, so they can confirm it instead of writing it.</p>
		</div>
		<EditPanel action="?/known" label="Edit what we know">
			{#snippet view()}
				<dl class="known">
					{#each details as { id, label } (id)}
						{@render fact(label, shown(id) || "Not known")}
					{/each}
					{@render fact(
						"Type of business",
						BUSINESSES[project.known.business as keyof typeof BUSINESSES] ?? "Not known"
					)}
					{@render fact("What they offer", project.known.services?.join(", ") || "Not known")}
				</dl>
			{/snippet}
			{#snippet fields()}
				{#each details as { id, label, type } (id)}
					<div class="field">
						<label for="known-{id}">{label}</label>
						<input
							id="known-{id}"
							name={id}
							{type}
							onchange={(e) => {
								if (type === "tel") e.currentTarget.value = formatPhone(e.currentTarget.value);
							}}
							value={shown(id)}
							maxlength="300"
							autocomplete="off"
						/>
					</div>
				{/each}
				<SelectField
					id="business"
					name="business"
					label="Type of business"
					options={BUSINESSES}
					value={project.known.business ?? ""}
					blank="Not set"
				/>
				<div class="field">
					<label for="services">What they offer, one on each line</label>
					<textarea
						id="services"
						name="services"
						value={project.known.services?.join("\n") ?? ""}
						maxlength="3000"></textarea>
				</div>
			{/snippet}
		</EditPanel>
	</section>

	<div class="stack">
		<section aria-labelledby="notes-title">
			<h2 id="notes-title" class="title">Private notes</h2>
			<ActionForm action="?/notes" button="Save">
				<div class="field">
					<label for="notes">Only you can see these</label>
					<textarea id="notes" name="notes" value={project.notes} maxlength="20000"></textarea>
				</div>
			</ActionForm>
		</section>

		<section aria-labelledby="timeline">
			<h2 id="timeline" class="title">Timeline</h2>
			<ol>
				{#each activity as entry (entry.id)}
					<li>
						<span>{describeActivity(entry)}</span>
						<time class="mute" datetime={entry.created_at}>{formatMoment(entry.created_at)}</time>
					</li>
				{:else}
					<li class="mute">Nothing yet.</li>
				{/each}
			</ol>
			{#if data.activity.length > RECENT}
				<button type="button" class="lnk more" onclick={() => (showAll = !showAll)}>
					{showAll ? "Show less" : "Show more"}
				</button>
			{/if}
		</section>
	</div>
</div>

<style>
	.top {
		display: grid;
		justify-items: start;
		gap: 16px;
		overflow-wrap: anywhere;
	}

	section {
		display: grid;
		align-content: start;
		gap: 24px;
		min-width: 0;
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 48px;
	}

	dt {
		font-size: 15px;
	}

	dd {
		font-size: 18px;
		overflow-wrap: anywhere;
	}

	.known {
		display: grid;
		gap: 16px;
	}

	.known > :global(div) {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		align-items: baseline;
		gap: 16px;
	}

	.suggested {
		margin-bottom: 40px;
	}

	fieldset {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
		gap: 0 32px;
	}

	legend {
		margin-bottom: 8px;
		font-weight: 500;
	}

	fieldset label {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 44px;
		cursor: pointer;
	}

	fieldset input {
		flex: none;
		width: 20px;
		height: 20px;
		accent-color: var(--brand);
	}

	.more,
	.download {
		justify-self: start;
	}

	.row,
	.columns {
		display: grid;
		gap: 20px 32px;
	}

	.columns,
	.stack {
		display: grid;
		align-content: start;
		gap: 48px;
	}

	summary {
		cursor: pointer;
		list-style: none;
	}

	.add {
		margin-bottom: 16px;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	ol {
		border-top: 1px solid var(--line);
	}

	ol li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 24px;
		padding: 10px 0;
		border-bottom: 1px solid var(--line);
		overflow-wrap: anywhere;
	}

	@media (min-width: 560px) {
		.row {
			grid-template-columns: 1fr 1fr;
		}

		.wide {
			grid-column: 1 / -1;
		}
	}

	@media (min-width: 1000px) {
		.row {
			grid-template-columns: repeat(4, 1fr);
		}

		.wide {
			grid-column: span 2;
		}

		.columns {
			grid-template-columns: 1fr 1fr;
			gap: 56px;
		}
	}
</style>
