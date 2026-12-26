<script lang="ts">
	import Icon from "#lib/components/Icon.svelte";
	import { onMount } from "svelte";

	type Theme = "light" | "dark";

	// The inline script in app.html sets the real theme before paint; this syncs to it
	let theme: Theme = $state("dark");
	onMount(() => {
		theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
	});

	function toggle() {
		theme = theme === "dark" ? "light" : "dark";
		document.documentElement.dataset.theme = theme;
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute("content", theme === "light" ? "#f2f1ed" : "#111111");
		try {
			localStorage.setItem("pm-theme", theme);
		} catch {
			// Storage blocked: the choice just won't persist
		}
	}
</script>

<!-- A switch: sun on the left, moon on the right, and a brand-blue knob over the current mode -->
<button
	class={["theme-toggle", { dark: theme === "dark" }]}
	role="switch"
	aria-checked={theme === "dark"}
	aria-label="Dark mode"
	onclick={toggle}
>
	<span class="theme-toggle__track">
		<span class="theme-toggle__icon">
			<Icon name="light_mode" color="currentColor" size="14" />
		</span>
		<span class="theme-toggle__icon"><Icon name="dark_mode" color="currentColor" size="14" /></span>
		<span class="theme-toggle__knob">
			<Icon name={theme === "dark" ? "dark_mode" : "light_mode"} color="currentColor" size="14" />
		</span>
	</span>
</button>

<style>
	/* The button keeps a 44px touch target around the smaller switch */
	.theme-toggle {
		display: inline-grid;
		place-items: center;
		min-width: 44px;
		height: 44px;
	}

	.theme-toggle__track {
		position: relative;
		display: flex;
		justify-content: space-between;
		align-items: center;
		width: 52px;
		height: 28px;
		padding: 0 6px;
		border: 1px solid var(--line-strong);
		border-radius: 14px;
		background: var(--surface);
		color: var(--mute);
		transition:
			border-color 0.3s,
			background-color 0.7s var(--ease-io);
	}

	.theme-toggle__icon {
		display: grid;
		place-items: center;
	}

	.theme-toggle__knob {
		position: absolute;
		top: 2px;
		left: 2px;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--brand);
		color: #fff;
		transition:
			translate 0.5s var(--ease-out),
			background-color 0.3s;
	}

	.dark .theme-toggle__knob {
		translate: 24px 0;
	}

	@media (hover: hover) {
		.theme-toggle:hover .theme-toggle__track {
			border-color: var(--ink);
		}

		.theme-toggle:hover .theme-toggle__knob {
			background: var(--brand-deep);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.theme-toggle__knob {
			transition: none;
		}
	}
</style>
