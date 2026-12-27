<script lang="ts">
	import { tick } from "svelte";
	import { toast } from "svelte-sonner";
	import { enhance } from "$app/forms";
	import { isOutstanding, STATUSES, WAITING, type Item } from "#lib/projects.ts";
	import ConfirmDelete from "./ConfirmDelete.svelte";
	import DateField from "./DateField.svelte";

	// One thing a project needs. Changing anything saves it straight away
	let { item }: { item: Item } = $props();

	let form: HTMLFormElement;
	let busy = $state(false);
	// Something was changed while the last change was still saving
	let next: Menus | null = null;
	let problem = $state("");
	const outstanding = $derived(isOutstanding(item));
	let due = $derived(item.due_on ?? "");

	type Menus = Pick<Item, "status" | "waiting_on"> & { due_on?: string | null };
	const menus = () =>
		(["status", "waiting_on"] as const).flatMap((name) => {
			const menu = form.elements.namedItem(name);
			return menu instanceof HTMLSelectElement ? [{ name, menu }] : [];
		});
	function show(values: Menus) {
		for (const { name, menu } of menus()) menu.value = values[name];
		due = values.due_on ?? "";
	}
</script>

<li class={{ finished: !outstanding }}>
	<span class="name">{item.label}</span>
	<div class="due">
		{#if outstanding}
			<DateField
				id="due-{item.id}"
				name="due_on"
				form="item-{item.id}"
				label="Due date for {item.label}"
				empty="Add due date"
				quiet
				quick
				bind:value={due}
				onpick={() => form.requestSubmit()}
			/>
		{/if}
	</div>
	<form
		bind:this={form}
		id="item-{item.id}"
		method="POST"
		action="?/item"
		aria-busy={busy}
		onchange={() => form.requestSubmit()}
		{@attach enhance(({ cancel, formData }) => {
			if (busy) {
				next = Object.fromEntries(formData) as Menus;
				return cancel();
			}
			busy = true;
			problem = "";
			return async ({ result, update }) => {
				if (result.type === "success") {
					await update({ reset: false });
					if (!next) {
						show(item);
						toast.success("Saved");
					}
				} else {
					next = null;
					show(item);
					problem = String(
						(result.type === "failure" && result.data?.problem) ||
							"That didn't save. Please try again."
					);
				}
				busy = false;
				if (next) {
					show(next);
					next = null;
					await tick();
					form.requestSubmit();
				}
			};
		})}
	>
		<input type="hidden" name="item" value={item.id} />
		<label class="visually-hidden" for="status-{item.id}">Status of {item.label}</label>
		<select id="status-{item.id}" name="status" value={item.status}>
			{#each Object.entries(STATUSES) as [key, text] (key)}<option value={key}>
					{text}
				</option>{/each}
		</select>
		{#if outstanding}
			<label class="visually-hidden" for="waiting-{item.id}">Waiting on for {item.label}</label>
			<select id="waiting-{item.id}" name="waiting_on" value={item.waiting_on}>
				{#each Object.entries(WAITING) as [key, text] (key)}<option value={key}>
						Waiting on {text.toLowerCase()}
					</option>{/each}
			</select>
		{:else}
			<input type="hidden" name="waiting_on" value={item.waiting_on} />
		{/if}
	</form>
	<ConfirmDelete
		action="?/removeItem"
		title="Remove this from the list?"
		description={`"${item.label}" will no longer be on this project's list.`}
		button="Remove"
		done="Removed"
		name="item"
		value={item.id}
		label="Remove"
		icon="close"
		about={item.label}
	/>
	<p class="problem" role="alert">{problem}</p>
</li>

<style>
	li {
		display: grid;
		grid-template-columns: 1fr auto auto;
		align-items: center;
		gap: 4px;
	}

	/* Lines the cross up with the panel's edge, not its circle */
	li > :global(.icon-btn) {
		margin-right: -12px;
	}

	.name {
		font-size: 17px;
		overflow-wrap: anywhere;
	}

	.finished .name {
		color: var(--mute);
	}

	form {
		grid-column: 1 / -1;
		grid-row: 2;
		display: grid;
		grid-template-columns: 2fr 3fr;
		gap: 12px;
	}

	select {
		min-width: 0;
		height: 44px;
		padding: 0 8px;
		font-size: 16px;
		color: var(--ink);
		background: var(--bg);
		border: 1px solid var(--line-strong);
		border-radius: 4px;
	}

	.finished select {
		color: var(--mute);
	}

	.problem {
		grid-column: 1 / -1;
	}

	.problem:empty {
		display: none;
	}

	@media (min-width: 720px) {
		li {
			grid-template-columns: 1fr auto 350px auto;
			column-gap: 12px;
		}

		form {
			grid-column: 3;
			grid-row: 1;
		}
	}
</style>
