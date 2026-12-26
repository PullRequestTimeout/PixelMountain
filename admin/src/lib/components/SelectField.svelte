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

	// Emptying a form goes back to this choice, instead of the first one
	function setDefault(select: HTMLSelectElement) {
		for (const option of select.options) option.defaultSelected = option.value === value;
	}
</script>

<div class="field">
	<label for={id}>{label}</label>
	<select {id} {name} {value} {required} {@attach setDefault}>
		{#if blank !== undefined}<option value="">{blank}</option>{/if}
		{#each Object.entries(options) as [key, text] (key)}
			<option value={key}>{text}</option>
		{/each}
	</select>
</div>
