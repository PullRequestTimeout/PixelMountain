<script lang="ts">
	import SiteFields from "#lib/components/SiteFields.svelte";
	import StepForm from "#lib/components/StepForm.svelte";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Add site | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Add site</h1>
<StepForm
	button="Add site"
	done="Site added"
	steps={[
		{ label: "Site", fields: about },
		{ label: "Checks", fields: more }
	]}
/>

{#snippet about()}<SiteFields part="about" clients={data.clients} />{/snippet}
{#snippet more()}<SiteFields part="more" clients={data.clients} />{/snippet}
