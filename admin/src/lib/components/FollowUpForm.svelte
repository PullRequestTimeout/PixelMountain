<script lang="ts">
	import { ANSWERS } from "#lib/forms/follow-up.ts";
	import { MAX_ASK_WORDS, MAX_FOLLOW_UP } from "#lib/forms/types.ts";
	import type { Item } from "#lib/projects.ts";
	import ActionForm from "./ActionForm.svelte";
	import SelectField from "./SelectField.svelte";

	// Makes a form from things Jacob added to the list, with the questions in his own words
	interface Props {
		items: Item[];
		contacts: { id: string; name: string }[];
	}

	let { items, contacts }: Props = $props();

	let picked = $state<string[]>([]);
	// An item can leave the list while it's ticked
	const chosen = $derived(items.filter((i) => picked.includes(i.id)));
	const full = $derived(chosen.length >= MAX_FOLLOW_UP);
</script>

<div class="panel">
	<div class="panel-head">
		<h3 class="panel-title">Ask for things you added</h3>
		<span class="mute">Up to {MAX_FOLLOW_UP} at a time</span>
	</div>
	<ActionForm
		action="?/createFollowUp"
		button="Make this form link"
		done="Link ready"
		onsaved={() => (picked = [])}
	>
		<ul>
			{#each items as item (item.id)}
				<li>
					<label class="pick">
						<input
							type="checkbox"
							name="item"
							value={item.id}
							bind:group={picked}
							disabled={full && !picked.includes(item.id)}
						/>
						<span>{item.label}</span>
					</label>
					{#if picked.includes(item.id)}
						<div class="question">
							<div class="field">
								<label for="ask-{item.id}">Your question, as they'll see it</label>
								<input
									id="ask-{item.id}"
									name="ask-{item.id}"
									maxlength="200"
									autocomplete="off"
									placeholder="Can you send me your new menu?"
									required
								/>
							</div>
							<SelectField
								id="answer-{item.id}"
								name="answer-{item.id}"
								label="They answer with"
								options={ANSWERS}
								value="words"
							/>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{#if chosen.length}
			<p class="mute">Keep each question to {MAX_ASK_WORDS} words. They can skip any of them.</p>
			<div class="who">
				<SelectField
					id="follow-up-contact"
					name="contact"
					label="Who it's for"
					options={Object.fromEntries(contacts.map((c) => [c.id, c.name]))}
					value={contacts[0].id}
				/>
			</div>
		{/if}
	</ActionForm>
</div>

<style>
	.panel {
		padding-bottom: 20px;
	}

	.pick {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 44px;
		font-size: 17px;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.pick input {
		flex: none;
		width: 20px;
		height: 20px;
		accent-color: var(--brand);
	}

	.pick:has(:disabled) {
		color: var(--mute);
		cursor: default;
	}

	.question {
		display: grid;
		gap: 20px 32px;
		padding: 8px 0 12px 34px;
	}

	@media (min-width: 720px) {
		.question {
			grid-template-columns: 2fr 1fr;
		}

		.who {
			max-width: 320px;
		}
	}
</style>
