<script lang="ts">
	interface Props {
		id: string;
		name: string;
		label: string;
		options: Record<string, string>;
		value?: string;
		// Adds an empty choice with this wording
		blank?: string;
		required?: boolean;
	}

	let { id, name, label, options, value = "", blank, required = false }: Props = $props();
</script>

<div class="field">
	<label for={id}>{label}</label>
	<select {id} {name} {value} {required}>
		{#if blank !== undefined}<option value="">{blank}</option>{/if}
		{#each Object.entries(options) as [key, text] (key)}
			<option value={key}>{text}</option>
		{/each}
	</select>
</div>
