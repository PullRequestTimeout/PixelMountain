<script lang="ts">
	import { tick } from "svelte";
	import { toast } from "svelte-sonner";
	import { enhance } from "$app/forms";
	import { isOutstanding, STATUSES, WAITING, type Item } from "#lib/projects.ts";
	import ConfirmDelete from "./ConfirmDelete.svelte";

	// One thing a project needs. Changing anything saves it straight away
	let { item }: { item: Item } = $props();

	let form: HTMLFormElement;
	let busy = $state(false);
	// Something was changed while the last change was still saving
	let next: Menus | null = null;
	let problem = $state("");
	const outstanding = $derived(isOutstanding(item));
	// The date stays out of the way until there is one
	let dating = $state(false);
	let due = $state<HTMLInputElement>();
	let timer: ReturnType<typeof setTimeout>;

	type Menus = Pick<Item, "status" | "waiting_on"> & { due_on?: string | null };
	const menus = () =>
		(["status", "waiting_on"] as const).flatMap((name) => {
			const menu = form.elements.namedItem(name);
			return menu instanceof HTMLSelectElement ? [{ name, menu }] : [];
		});
	function show(values: Menus) {
		for (const { name, menu } of menus()) menu.value = values[name];
		if (due) due.value = values.due_on ?? "";
	}

	async function addDate() {
		dating = true;
		await tick();
		due?.focus();
	}

	// Typing a date changes it several times, and a year starts out as 0002
	function saveDate(wait: number) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (!due || due.value === (item.due_on ?? "") || !due.validity.valid) return;
			form.requestSubmit();
		}, wait);
	}
</script>

<li class={{ finished: !outstanding }}>
	<div class="what">
		<span class="name">{item.label}</span>
		{#if outstanding}
			{#if item.due_on || dating}
				<label class="due mute">
					Due
					<input
						bind:this={due}
						form="item-{item.id}"
						name="due_on"
						type="date"
						min="2020-01-01"
						value={item.due_on ?? ""}
						aria-label="Due date for {item.label}"
						onchange={() => saveDate(1000)}
						onblur={() => saveDate(0)}
					/>
				</label>
			{:else}
				<button type="button" class="date mute" onclick={addDate}>
					Add due date<span class="visually-hidden">{" "}for {item.label}</span>
				</button>
			{/if}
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
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 4px 12px;
	}

	.name {
		font-size: 17px;
		overflow-wrap: anywhere;
	}

	.due {
		display: flex;
		align-items: center;
		gap: 10px;
		width: fit-content;
		font-size: 15px;
	}

	.due input {
		height: 44px;
		font-size: 16px;
		color: var(--ink);
		background: transparent;
	}

	.date {
		display: block;
		min-height: 32px;
		font-size: 15px;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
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
			grid-template-columns: 1fr 350px auto;
		}

		form {
			grid-column: 2;
			grid-row: 1;
		}
	}
</style>
