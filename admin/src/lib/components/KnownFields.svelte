<script lang="ts">
	import { formatPhone } from "#lib/phone.ts";
	import { BUSINESSES, type Known } from "#lib/projects.ts";
	import SelectField from "./SelectField.svelte";
	import Steps from "./Steps.svelte";

	// Changes what's known about a client, 3 fields at a time. Save works from any step
	let { known }: { known: Known } = $props();
	let step = $state(0);
	const saved = (id: string) => known.details?.[id] ?? "";
</script>

{#snippet detail(id: string, label: string, type = "text")}
	<div class="field">
		<label for="known-{id}">{label}</label>
		<input
			id="known-{id}"
			name={id}
			{type}
			onchange={(e) => {
				if (type === "tel") e.currentTarget.value = formatPhone(e.currentTarget.value);
			}}
			value={type === "tel" ? formatPhone(saved(id)) : saved(id)}
			maxlength="300"
			autocomplete="off"
		/>
	</div>
{/snippet}

<Steps
	steps={["Contact", "Business", "Services"]}
	current={step}
	free
	onpick={(to) => (step = to)}
/>
<div role="group" aria-label="Contact" hidden={step !== 0}>
	{@render detail("name", "Business name")}
	{@render detail("phone", "Phone", "tel")}
	{@render detail("email", "Email")}
</div>
<div role="group" aria-label="Business" hidden={step !== 1}>
	{@render detail("address", "Address")}
	{@render detail("hours", "Hours")}
	<SelectField
		id="business"
		name="business"
		label="Type of business"
		options={BUSINESSES}
		value={known.business ?? ""}
		blank="Not set"
	/>
</div>
<div role="group" aria-label="Services" hidden={step !== 2}>
	<div class="field">
		<label for="services">What they offer, one on each line</label>
		<textarea
			id="services"
			name="services"
			value={known.services?.join("\n") ?? ""}
			maxlength="3000"></textarea>
	</div>
</div>

<style>
	[role="group"] {
		display: grid;
		gap: 20px;
	}

	[hidden] {
		display: none;
	}
</style>
