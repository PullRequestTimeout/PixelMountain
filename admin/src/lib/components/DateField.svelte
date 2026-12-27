<script lang="ts">
	import { today } from "@internationalized/date";
	import { Popover } from "bits-ui";
	import { tick, untrack } from "svelte";
	import { formatShortDay } from "#lib/projects.ts";
	import { TIME_ZONE } from "#lib/time.ts";
	import Icon from "./Icon.svelte";
	import MonthCalendar from "./MonthCalendar.svelte";

	// A date in a form, picked from a calendar
	interface Props {
		id: string;
		name: string;
		label: string;
		value?: string;
		// Only the date, or a calendar icon until there is one. For lists
		quiet?: boolean;
		empty?: string;
		// The form it belongs to, if it isn't inside it
		form?: string;
		// Today, tomorrow and in a week
		quick?: boolean;
		onpick?: () => void;
	}

	let {
		id,
		name,
		label,
		value = $bindable(""),
		quiet = false,
		empty = "Choose a date",
		form,
		quick = false,
		onpick
	}: Props = $props();

	let open = $state(false);
	let input: HTMLInputElement;
	let pop = $state<HTMLElement>();
	const initial = untrack(() => value);
	const now = today(TIME_ZONE);
	const shortcuts = [
		{ text: "Today", day: now.toString() },
		{ text: "Tomorrow", day: now.add({ days: 1 }).toString() },
		{ text: "In a week", day: now.add({ days: 7 }).toString() }
	];

	async function pick(day: string) {
		open = false;
		if (day === value) return;
		value = day;
		// The form reads the field, so it has to be up to date first
		await tick();
		input.dispatchEvent(new Event("input", { bubbles: true }));
		onpick?.();
	}

	// Emptying a form leaves hidden fields as they are
	function followReset(field: HTMLInputElement) {
		const reset = () => (value = initial);
		const parent = field.form;
		parent?.addEventListener("reset", reset);
		return () => parent?.removeEventListener("reset", reset);
	}
</script>

<div class={{ field: !quiet }}>
	<span id="{id}-label" class={quiet ? "visually-hidden" : "label-text"}>{label}</span>
	<input bind:this={input} type="hidden" {name} {value} {form} {@attach followReset} />
	<Popover.Root bind:open>
		<Popover.Trigger {id} type="button" aria-labelledby="{id}-label {id}">
			{#snippet child({ props })}
				<!-- One button for all of them, so it keeps its focus when a date is picked -->
				<button
					{...props}
					class={quiet && !value
						? "icon-btn"
						: ["trigger", quiet ? "quiet" : "boxed", !value && "unset"]}
				>
					{#if quiet && !value}
						<Icon name="calendar" size="20" /><span class="visually-hidden">{empty}</span>
					{:else}
						{value ? `${quiet ? "Due " : ""}${formatShortDay(value)}` : empty}
						{#if !quiet}<Icon name="calendar" size="20" />{/if}
					{/if}
				</button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				aria-label={label}
				side="right"
				sideOffset={12}
				collisionPadding={12}
				onOpenAutoFocus={(e) => {
					e.preventDefault();
					// The chosen day, or today. The arrow keys move from there. It isn't in place yet, so
					// scrolling to it would move the page
					pop
						?.querySelector<HTMLElement>('[data-calendar-day][tabindex="0"]')
						?.focus({ preventScroll: true });
				}}
			>
				{#snippet child({ props, wrapperProps, open })}
					{#if open}
						<div {...wrapperProps} class="place">
							<div {...props} bind:this={pop} class="pop">
								{#if quick}
									<div class="quick">
										{#each shortcuts as { text, day } (text)}
											<button type="button" aria-pressed={day === value} onclick={() => pick(day)}>
												{text}
											</button>
										{/each}
									</div>
								{/if}
								<MonthCalendar {value} {label} onpick={pick} />
								{#if value}
									<button type="button" class="remove" onclick={() => pick("")}>Remove date</button>
								{/if}
							</div>
						</div>
					{/if}
				{/snippet}
			</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
</div>

<style>
	.label-text {
		font-size: 15px;
		color: var(--mute);
	}

	.trigger {
		cursor: pointer;
		text-align: left;
	}

	.boxed {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 44px;
		padding: 8px 0;
		font-size: 17px;
		border-bottom: 1px solid var(--line-strong);
	}

	.quiet {
		min-height: 44px;
		font-size: 15px;
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 4px;
	}

	.icon-btn,
	.unset {
		color: var(--mute);
	}

	/* Beside the date, where it can slide up or down until all of it fits. Over the phone's tab bar */
	.place {
		z-index: 50 !important;
	}

	@media (max-width: 719px) {
		.place {
			position: fixed !important;
			inset: auto 12px max(12px, env(safe-area-inset-bottom)) !important;
			display: grid;
			justify-items: center;
			transform: none !important;
		}
	}

	.pop {
		width: 320px;
		max-height: calc(100dvh - 24px);
		overflow-y: auto;
		padding: 12px;
		color: var(--ink);
		background: var(--bg);
		border: 1px solid var(--line-strong);
		border-radius: 6px;
		box-shadow: 0 12px 32px rgb(0 0 0 / 0.22);
		animation: open 0.2s var(--ease-out);
	}

	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}

	.quick {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
		margin-bottom: 8px;
	}

	.quick button {
		min-height: 40px;
		font-size: 15px;
		font-weight: 500;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		cursor: pointer;
	}

	.quick [aria-pressed="true"] {
		border-color: var(--brand);
		background: color-mix(in srgb, var(--brand) 14%, transparent);
	}

	.remove {
		width: 100%;
		min-height: 44px;
		margin-top: 8px;
		font-size: 15px;
		font-weight: 500;
		border-top: 1px solid var(--line);
		cursor: pointer;
	}

	@media (hover: hover) {
		.quick button:hover {
			border-color: var(--ink);
		}

		.quiet:hover {
			color: var(--ink);
			text-decoration-color: currentColor;
		}
	}
</style>
