<script lang="ts">
	import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
	import ActionForm from "./ActionForm.svelte";
	import Icon from "./Icon.svelte";

	interface Props {
		action: string;
		title: string;
		description: string;
		// On the button inside the dialog
		button: string;
		done: string;
		// Sent with it, to say which one
		name?: string;
		value?: string;
		label: string;
		// Read out after the label, where several look the same
		about?: string;
		// Shown in place of the label, which is still read out
		icon?: string;
	}

	let { action, title, description, button, done, name, value, label, about, icon }: Props =
		$props();
	let open = $state(false);
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Trigger
		class={icon
			? "grid size-11 place-items-center text-muted-foreground hover:text-foreground"
			: "lnk"}
	>
		{#if icon}
			<Icon name={icon} size="20" /><span class="visually-hidden">{label} {about}</span>
		{:else}
			{label}{#if about}<span class="visually-hidden">{" "}{about}</span>{/if}
		{/if}
	</AlertDialog.Trigger>
	<AlertDialog.Content>
		<AlertDialog.Header class="place-items-start text-left">
			<AlertDialog.Title>{title}</AlertDialog.Title>
			<AlertDialog.Description>{description}</AlertDialog.Description>
		</AlertDialog.Header>
		<ActionForm {action} {button} {done} onsaved={() => (open = false)}>
			{#if name}<input type="hidden" {name} {value} />{/if}
			{#snippet extra()}
				<!-- Without a type it would submit the form, and delete -->
				<AlertDialog.Cancel type="button" class="btn btn--line h-12 text-base">
					Keep it
				</AlertDialog.Cancel>
			{/snippet}
		</ActionForm>
	</AlertDialog.Content>
</AlertDialog.Root>
