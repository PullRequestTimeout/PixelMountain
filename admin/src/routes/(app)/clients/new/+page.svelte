<script lang="ts">
	import SelectField from "#lib/components/SelectField.svelte";
	import StepForm from "#lib/components/StepForm.svelte";
	import { formatPhone } from "#lib/phone.ts";
	import { PACKAGES, STAGES } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const lead = $derived(data.lead);
</script>

<svelte:head><title>Add client | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Add client</h1>
<StepForm
	button="Add client"
	done="Client added"
	steps={[
		{ label: "Client", fields: client },
		{ label: "Contact", fields: contact },
		{ label: "Project", fields: project }
	]}
/>

{#snippet client()}
	<input type="hidden" name="lead" value={lead?.id ?? ""} />
	<div class="field">
		<label for="business">Business name</label>
		<input
			id="business"
			name="business"
			defaultValue={lead?.business || lead?.name || ""}
			maxlength="200"
			autocomplete="off"
			required
		/>
	</div>
	<div class="field">
		<label for="contact">Main contact</label>
		<input
			id="contact"
			name="contact"
			defaultValue={lead?.name ?? ""}
			maxlength="200"
			autocomplete="off"
			required
		/>
	</div>
{/snippet}

{#snippet contact()}
	<div class="field">
		<label for="email">Email (optional)</label>
		<input
			id="email"
			name="email"
			type="email"
			defaultValue={lead?.email ?? ""}
			maxlength="320"
			autocomplete="off"
		/>
	</div>
	<div class="field">
		<label for="phone">Phone (optional)</label>
		<input
			id="phone"
			name="phone"
			type="tel"
			defaultValue={lead?.phone ?? ""}
			onchange={(e) => (e.currentTarget.value = formatPhone(e.currentTarget.value))}
			maxlength="40"
			autocomplete="off"
		/>
	</div>
{/snippet}

{#snippet project()}
	<div class="field">
		<label for="project">Project name</label>
		<input
			id="project"
			name="project"
			maxlength="200"
			value="Website"
			autocomplete="off"
			required
		/>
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
{/snippet}
