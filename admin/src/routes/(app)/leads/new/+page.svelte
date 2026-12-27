<script lang="ts">
	import BasisFields from "#lib/components/BasisFields.svelte";
	import StepForm from "#lib/components/StepForm.svelte";
	import { formatPhone } from "#lib/phone.ts";
</script>

<svelte:head><title>Add lead | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Add lead</h1>
<StepForm
	button="Add lead"
	done="Lead added"
	steps={[
		{ label: "Who", fields: who },
		{ label: "Contact", fields: contact },
		{ label: "Permission", fields: why }
	]}
/>

{#snippet who()}
	<div class="field">
		<label for="name">Their name</label>
		<input id="name" name="name" maxlength="200" autocomplete="off" required />
	</div>
	<div class="field">
		<label for="business">Business (optional)</label>
		<input id="business" name="business" maxlength="200" autocomplete="off" />
	</div>
{/snippet}

{#snippet contact()}
	<div class="field">
		<label for="email">Email (optional)</label>
		<input id="email" name="email" type="email" maxlength="320" autocomplete="off" />
	</div>
	<div class="field">
		<label for="phone">Phone (optional)</label>
		<input
			id="phone"
			name="phone"
			type="tel"
			onchange={(e) => (e.currentTarget.value = formatPhone(e.currentTarget.value))}
			maxlength="40"
			autocomplete="off"
		/>
	</div>
{/snippet}

{#snippet why()}<BasisFields />{/snippet}
