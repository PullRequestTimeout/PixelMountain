<script lang="ts">
	import { BASES, BASIS_RULES, type Basis } from "#lib/leads.ts";
	import DateField from "./DateField.svelte";

	// Why the law allows an email to this lead, and what there is to show for it
	interface Props {
		basis?: Basis | "";
		on?: string;
		found?: string;
		referrer?: string;
	}

	let { basis = "", on = "", found = "", referrer = "" }: Props = $props();
	// svelte-ignore state_referenced_locally
	let chosen = $state(basis);
	const id = $props.id();
</script>

<div class="field">
	<label for="basis-{id}">Why you can email them</label>
	<select id="basis-{id}" name="basis" bind:value={chosen} required>
		<option value="">Choose one</option>
		{#each Object.entries(BASES) as [key, label] (key)}<option value={key}>{label}</option>{/each}
	</select>
</div>
{#if chosen}
	<p class="mute">{BASIS_RULES[chosen]}</p>
	{#if chosen === "published" || chosen === "gave"}
		<div class="field">
			<label for="found-{id}">
				{chosen === "published" ? "The page it's on" : "Where, and how they gave it to you"}
			</label>
			<input id="found-{id}" name="found" defaultValue={found} maxlength="500" autocomplete="off" />
		</div>
	{:else if chosen === "referral"}
		<div class="field">
			<label for="referrer-{id}">Who referred you, first and last name</label>
			<input
				id="referrer-{id}"
				name="referrer"
				defaultValue={referrer}
				maxlength="200"
				autocomplete="off"
			/>
		</div>
	{:else}
		<DateField
			id="on-{id}"
			name="basis_on"
			label={chosen === "asked" ? "When they got in touch" : "When they last bought something"}
			value={on}
		/>
	{/if}
{/if}
