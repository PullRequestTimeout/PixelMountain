<script lang="ts">
	import { ANSWERS, MAX_PICKS, startingAsk, type AnswerKind } from "#lib/forms/follow-up.ts";
	import { MAX_ASK_WORDS, MAX_FOLLOW_UP } from "#lib/forms/types.ts";
	import type { Item } from "#lib/projects.ts";
	import ActionForm from "./ActionForm.svelte";

	// Makes a form from things the first form doesn't cover, with the questions in Jacob's own words
	interface Props {
		items: Item[];
		contacts: { id: string; name: string }[];
		// Whether they can be asked for a login
		logins: boolean;
	}

	let { items, contacts, logins }: Props = $props();

	let picked = $state<string[]>([]);
	// How each is answered, once it's been changed
	let changed = $state<Record<string, AnswerKind>>({});
	const kindOf = ({ id, key }: Item) => changed[id] ?? startingAsk(key).answer;
	const kinds = $derived(
		Object.entries(ANSWERS).filter(([kind]) => kind !== "login" || logins) as [AnswerKind, string][]
	);
	// An item can leave the list while it's ticked
	const chosen = $derived(items.filter((i) => picked.includes(i.id)));
	const full = $derived(chosen.length >= MAX_FOLLOW_UP);
</script>

<div class="panel">
	<div class="panel-head">
		<h3 class="panel-title">Ask for something on the list</h3>
		<span class="mute">Up to {MAX_FOLLOW_UP} at a time</span>
	</div>
	<ActionForm
		action="?/createFollowUp"
		button="Make this form link"
		done="Link ready"
		onsaved={() => ((picked = []), (changed = {}))}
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
									defaultValue={startingAsk(item.key).ask}
									required
								/>
							</div>
							<div class="field">
								<label for="answer-{item.id}">They answer with</label>
								<select
									id="answer-{item.id}"
									name="answer-{item.id}"
									value={kindOf(item)}
									onchange={(e) => (changed[item.id] = e.currentTarget.value as AnswerKind)}
								>
									{#each kinds as [value, label] (value)}<option {value}>{label}</option>{/each}
								</select>
							</div>
							{#if kindOf(item) === "pick"}
								<div class="field wide">
									<label for="choices-{item.id}">Up to {MAX_PICKS} choices, one on each line</label>
									<textarea
										id="choices-{item.id}"
										name="choices-{item.id}"
										maxlength="1000"
										required></textarea>
								</div>
							{/if}
							{#if kindOf(item) === "login"}
								<p class="mute wide">
									Try "Done, or a call" first, to ask for an invitation. A password is the fallback.
								</p>
							{:else}
								<div class="field wide">
									<label for="look-{item.id}">
										Link for them to look at first, if there is one
									</label>
									<input
										id="look-{item.id}"
										name="look-{item.id}"
										type="url"
										maxlength="2000"
										autocomplete="off"
									/>
								</div>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
		{#if chosen.length}
			<p class="mute">
				Keep each question to {MAX_ASK_WORDS} words. They can skip any of them. "{ANSWERS.approve}"
				counts as two.
			</p>
			<div class="who field">
				<label for="follow-up-contact">Who it's for</label>
				<select id="follow-up-contact" name="contact">
					{#each contacts as { id, name } (id)}<option value={id}>{name}</option>{/each}
				</select>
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
		.wide {
			grid-column: 1 / -1;
		}

		.question {
			grid-template-columns: 2fr 1fr;
		}

		.who {
			max-width: 320px;
		}
	}
</style>
