<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import ConfirmDelete from "#lib/components/ConfirmDelete.svelte";
	import { dialable, formatPhone } from "#lib/phone.ts";
	import DateField from "#lib/components/DateField.svelte";
	import EditPanel from "#lib/components/EditPanel.svelte";
	import ProjectList from "#lib/components/ProjectList.svelte";
	import SelectField from "#lib/components/SelectField.svelte";
	import {
		formatDay,
		formatMoment,
		isOutstanding,
		PACKAGES,
		STAGES,
		type Item
	} from "#lib/projects.ts";
	import { describeFailed } from "#lib/email-problems.ts";
	import { describeKinds } from "#lib/unsubscribe.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const client = $derived(data.client);
	// The contact being changed, or "new"
	let editing = $state("");

	const outstanding = ({ items }: { items: Pick<Item, "status">[] }) => {
		const count = items.filter(isOutstanding).length;
		return count ? `${count} outstanding` : "Nothing outstanding";
	};
</script>

<svelte:head><title>{client.name} | Pixel Mountain Admin</title></svelte:head>

{#snippet person(id: string, name = "", email = "", phone = "")}
	<div class="field">
		<label for="name-{id}">Name</label>
		<input id="name-{id}" name="name" value={name} maxlength="200" autocomplete="off" required />
	</div>
	<div class="field">
		<label for="email-{id}">Email</label>
		<input
			id="email-{id}"
			name="email"
			type="email"
			value={email}
			maxlength="320"
			autocomplete="off"
		/>
	</div>
	<div class="field">
		<label for="phone-{id}">Phone</label>
		<input
			id="phone-{id}"
			name="phone"
			type="tel"
			value={formatPhone(phone)}
			onchange={(e) => (e.currentTarget.value = formatPhone(e.currentTarget.value))}
			maxlength="40"
			autocomplete="off"
		/>
	</div>
{/snippet}

{#snippet cancel()}
	<button type="button" class="lnk" onclick={() => (editing = "")}>Cancel</button>
{/snippet}

<div class="top">
	<EditPanel action="?/rename" label="Edit name">
		{#snippet view()}<h1 class="h2">{client.name}</h1>{/snippet}
		{#snippet fields()}
			<div class="field">
				<label for="name">Business name</label>
				<input
					id="name"
					name="name"
					value={client.name}
					maxlength="200"
					autocomplete="off"
					required
				/>
			</div>
		{/snippet}
	</EditPanel>
	<div class="heard">
		<p class="mute">
			{client.last_heard_at
				? `Last heard from ${formatMoment(client.last_heard_at)}`
				: "No reply recorded yet"}
		</p>
		<ActionForm action="?/heard" button="Heard from them" done="Recorded" line />
	</div>
</div>

<div class="columns">
	<div class="stack">
		<section class="panel" aria-labelledby="projects">
			<div class="panel-head">
				<h2 id="projects" class="panel-title">Projects</h2>
				<span class="mute">{client.projects.length}</span>
			</div>
			{#if client.projects.length}
				<ProjectList projects={client.projects} note={outstanding} now={data.now} />
			{:else}
				<p class="panel-empty mute">No projects.</p>
			{/if}
			<details>
				<summary class="lnk">Add project</summary>
				<ActionForm action="?/addProject" button="Add project" done="Project added">
					<div class="field">
						<label for="project">Project name</label>
						<input id="project" name="name" maxlength="200" autocomplete="off" required />
					</div>
					<SelectField
						id="package"
						name="package"
						label="Package"
						options={PACKAGES}
						blank="Choose one"
						required
					/>
					<SelectField id="stage" name="stage" label="Stage" options={STAGES} value="intake" />
				</ActionForm>
			</details>
		</section>

		<section class="panel" aria-labelledby="contacts">
			<div class="panel-head">
				<h2 id="contacts" class="panel-title">Contacts</h2>
				<span class="mute">{client.contacts.length}</span>
			</div>
			<ul>
				{#each client.contacts as contact (contact.id)}
					<li>
						{#if editing === contact.id}
							<ActionForm
								action="?/saveContact"
								button="Save"
								onsaved={() => (editing = "")}
								extra={cancel}
							>
								<input type="hidden" name="contact" value={contact.id} />
								{@render person(contact.id, contact.name, contact.email ?? "", contact.phone ?? "")}
							</ActionForm>
						{:else}
							<div class="person">
								<p class="name">
									{contact.name}{#if contact.is_main}<span class="mute">
											{" "}(main contact)
										</span>{/if}
								</p>
								{#if !contact.is_main || client.contacts.length === 1}
									<ConfirmDelete
										action="?/removeContact"
										title="Remove {contact.name}?"
										description="Their name, email and phone number will be deleted."
										button="Remove"
										done="Removed"
										name="contact"
										value={contact.id}
										label="Remove"
										icon="close"
										about={contact.name}
									/>
								{/if}
							</div>
							{#if contact.email}<a class="reach" href="mailto:{contact.email}">
									{contact.email}
								</a>{/if}
							{#if contact.email_failed}
								<p>{describeFailed(contact.email_failed, contact.name)}</p>
							{/if}
							{#if contact.unsubscribed.length}
								<p class="mute">
									Unsubscribed from {describeKinds(contact.unsubscribed, "conjunction")}
								</p>
							{/if}
							{#if contact.phone}<a class="reach" href="tel:{dialable(contact.phone)}">
									{formatPhone(contact.phone)}
								</a>{/if}
							<div class="actions">
								<button class="lnk" onclick={() => (editing = contact.id)}>
									Edit<span class="visually-hidden">{" "}{contact.name}</span>
								</button>
								{#if !contact.is_main}
									<ActionForm action="?/makeMain" button="Make main contact" line>
										<input type="hidden" name="contact" value={contact.id} />
									</ActionForm>
								{/if}
							</div>
						{/if}
					</li>
				{:else}
					<li class="mute">No contacts.</li>
				{/each}
			</ul>
			<div class="panel-body">
				{#if editing === "new"}
					<ActionForm
						action="?/addContact"
						button="Add contact"
						done="Contact added"
						onsaved={() => (editing = "")}
						extra={cancel}
					>
						{@render person("new")}
					</ActionForm>
				{:else}
					<button class="lnk" onclick={() => (editing = "new")}>Add contact</button>
				{/if}
			</div>
		</section>
	</div>

	<div class="stack">
		<section class="panel" aria-labelledby="notes-title">
			<div class="panel-head"><h2 id="notes-title" class="panel-title">Private notes</h2></div>
			<div class="panel-body">
				<ActionForm action="?/notes" button="Save">
					<div class="field">
						<label for="notes">Only you can see these</label>
						<textarea id="notes" name="notes" value={client.notes} maxlength="20000"></textarea>
					</div>
				</ActionForm>
			</div>
		</section>
		<section class="panel" aria-labelledby="reminders">
			<div class="panel-head"><h2 id="reminders" class="panel-title">Reminders</h2></div>
			<div class="panel-body">
				<EditPanel action="?/pause" label={data.pausedUntil ? "Change" : "Pause reminders"}>
					{#snippet view()}
						<p>
							{data.pausedUntil
								? `Paused until ${formatDay(data.pausedUntil)}.`
								: "You'll be asked before any reminder goes to this client."}
						</p>
					{/snippet}
					{#snippet fields()}
						<DateField id="until" name="until" label="Pause until" value={data.pausedUntil} />
					{/snippet}
				</EditPanel>
			</div>
		</section>
	</div>
</div>

<div>
	<ConfirmDelete
		action="?/remove"
		title="Delete {client.name}?"
		description="This also deletes their contacts, projects and answers. It can't be undone."
		button="Delete client"
		done="Client deleted"
		label="Delete client"
	/>
</div>

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: space-between;
		gap: 24px;
		overflow-wrap: anywhere;
	}

	.heard {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 20px;
	}

	summary {
		margin-bottom: 12px;
	}

	li {
		display: grid;
		justify-items: start;
	}

	li > :global(form) {
		width: 100%;
	}

	.person {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
	}

	.person > :global(.icon-btn) {
		margin-right: -12px;
	}

	.name {
		font-size: 18px;
		font-weight: 500;
	}

	.reach {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		color: var(--link);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 24px;
		margin-top: 4px;
	}
</style>
