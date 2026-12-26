<script lang="ts">
	import { parseDate, today } from "@internationalized/date";
	import { Calendar } from "bits-ui";
	import { TIME_ZONE } from "#lib/time.ts";
	import Icon from "./Icon.svelte";

	// A month to pick a day from. Dates are text, like 2027-01-04
	interface Props {
		value?: string;
		onpick: (day: string) => void;
		// Read out with the month
		label: string;
		// Nothing before today
		future?: boolean;
	}

	let { value = "", onpick, label, future = false }: Props = $props();

	const now = today(TIME_ZONE);
	const chosen = $derived(value ? parseDate(value) : undefined);
	const years = $derived.by(() => {
		const first = Math.min(future ? now.year : now.year - 10, chosen?.year ?? now.year);
		const last = Math.max(now.year + 5, chosen?.year ?? now.year);
		return Array.from({ length: last - first + 1 }, (_, i) => first + i);
	});
</script>

<Calendar.Root
	type="single"
	locale="en-CA"
	weekdayFormat="short"
	fixedWeeks
	preventDeselect
	calendarLabel={label}
	minValue={future ? now : undefined}
	value={chosen}
	placeholder={chosen ?? now}
	onValueChange={(day) => day && onpick(day.toString())}
>
	{#snippet children({ months, weekdays })}
		<div class="head">
			<Calendar.PrevButton aria-label="Previous month">
				<Icon name="arrow-left" size="20" />
			</Calendar.PrevButton>
			<div class="when">
				<Calendar.MonthSelect aria-label="Month" />
				<Calendar.YearSelect aria-label="Year" {years} />
			</div>
			<Calendar.NextButton aria-label="Next month">
				<Icon name="arrow-right" size="20" />
			</Calendar.NextButton>
		</div>
		{#each months as month (month.value.toString())}
			<Calendar.Grid>
				<Calendar.GridHead>
					<Calendar.GridRow>
						{#each weekdays as day (day)}
							<Calendar.HeadCell>{day.slice(0, 2)}</Calendar.HeadCell>
						{/each}
					</Calendar.GridRow>
				</Calendar.GridHead>
				<Calendar.GridBody>
					{#each month.weeks as week (week[0].toString())}
						<Calendar.GridRow>
							{#each week as date (date.toString())}
								<Calendar.Cell {date} month={month.value}>
									<!-- Picking the same day again isn't a change, but it's still an answer -->
									<Calendar.Day onclick={() => date.toString() === value && onpick(value)} />
								</Calendar.Cell>
							{/each}
						</Calendar.GridRow>
					{/each}
				</Calendar.GridBody>
			</Calendar.Grid>
		{/each}
	{/snippet}
</Calendar.Root>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 8px;
	}

	.head :global(button) {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 4px;
		cursor: pointer;
	}

	.head :global(button[data-disabled]) {
		opacity: 0.3;
		cursor: default;
	}

	.when {
		display: flex;
		gap: 2px;
	}

	.when :global(select) {
		appearance: none;
		height: 44px;
		padding: 0 6px;
		font-size: 17px;
		font-weight: 600;
		color: var(--ink);
		background: transparent;
		border-radius: 4px;
		cursor: pointer;
	}

	.when :global(option) {
		color: var(--ink);
		background: var(--bg);
	}

	:global([data-calendar-grid]) {
		width: 100%;
		table-layout: fixed;
		border-collapse: collapse;
	}

	:global([data-calendar-head-cell]) {
		height: 32px;
		font-size: 13px;
		font-weight: 500;
		color: var(--mute);
	}

	:global([data-calendar-cell]) {
		padding: 1px;
	}

	:global([data-calendar-day]) {
		position: relative;
		display: grid;
		place-items: center;
		height: var(--day, 40px);
		font-size: 16px;
		font-variant-numeric: tabular-nums;
		border-radius: 4px;
		cursor: pointer;
		user-select: none;
	}

	/* The rows stay, so the calendar keeps its height from month to month */
	:global([data-calendar-day][data-outside-month]) {
		visibility: hidden;
	}

	:global([data-calendar-day][data-disabled]) {
		color: var(--mute);
		opacity: 0.5;
		cursor: default;
	}

	:global([data-calendar-day][data-today])::after {
		content: "";
		position: absolute;
		bottom: 5px;
		width: 4px;
		height: 4px;
		background: currentColor;
	}

	:global([data-calendar-day][data-selected]) {
		font-weight: 600;
		color: #fff;
		background: var(--brand);
	}

	@media (hover: hover) {
		.head :global(button:not([data-disabled]):hover),
		.when :global(select:hover),
		:global([data-calendar-day]:not([data-selected], [data-disabled]):hover) {
			background: color-mix(in srgb, var(--ink) 10%, transparent);
		}
	}
</style>
