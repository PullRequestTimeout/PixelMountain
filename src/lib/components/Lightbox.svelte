<script lang="ts">
	import Icon from "$lib/components/Icon.svelte";
	import type { Img } from "$lib/content/types";
	import { onMount, tick } from "svelte";

	interface Props {
		items: (Img & { title?: string })[];
		index: number;
		series: string;
		onclose: () => void;
	}

	let { items, index = $bindable(), series, onclose }: Props = $props();

	let dialog: HTMLElement;
	let closeButton: HTMLButtonElement;
	let touchX: number | null = null;

	const pad = (n: number) => String(n).padStart(2, "0");
	let item = $derived(items[index]);

	const prev = () => (index = (index - 1 + items.length) % items.length);
	const next = () => (index = (index + 1) % items.length);

	onMount(() => {
		// Remember the thumbnail that opened the lightbox so focus can go back to it
		const trigger = document.activeElement as HTMLElement | null;
		const background = document.querySelectorAll<HTMLElement>(
			".navbar, main, .site-cta, .site-footer"
		);
		background.forEach((el) => (el.inert = true));
		document.documentElement.style.overflow = "hidden";
		tick().then(() => closeButton.focus());

		return () => {
			background.forEach((el) => (el.inert = false));
			document.documentElement.style.overflow = "";
			trigger?.focus();
		};
	});

	function onKeydown(event: KeyboardEvent) {
		if (event.key === "Escape") onclose();
		else if (event.key === "ArrowLeft") prev();
		else if (event.key === "ArrowRight") next();
		else if (event.key === "Tab") {
			// Keep focus on the lightbox controls
			const focusable = dialog.querySelectorAll<HTMLElement>("button");
			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}
	}

	function onTouchEnd(event: TouchEvent) {
		if (touchX === null) return;
		const dx = event.changedTouches[0].clientX - touchX;
		if (Math.abs(dx) > 50) {
			if (dx > 0) prev();
			else next();
		}
		touchX = null;
	}
</script>

<div
	class="lightbox"
	bind:this={dialog}
	role="dialog"
	aria-modal="true"
	aria-label="{series} photo viewer"
	tabindex="-1"
	onkeydown={onKeydown}
	ontouchstart={(e) => (touchX = e.touches[0].clientX)}
	ontouchend={onTouchEnd}
>
	<div class="lightbox__top label">
		<span aria-live="polite">{pad(index + 1)} / {pad(items.length)} — {series}</span>
		<button
			class="lightbox__btn lightbox__close"
			bind:this={closeButton}
			aria-label="Close"
			onclick={onclose}
		>
			<Icon name="close" color="currentColor" size="20" />
		</button>
	</div>

	<div class="lightbox__stage">
		{#key index}
			<img
				src={item.src}
				srcset={item.srcset}
				sizes="min(100vw, {Math.round((item.width / item.height) * 100)}vh)"
				alt={item.alt}
				width={item.width}
				height={item.height}
			/>
		{/key}
	</div>

	<div class="lightbox__bottom">
		<p class="label">{item.caption ?? item.title ?? ""}</p>
		<div class="lightbox__nav">
			<button class="lightbox__btn" aria-label="Previous photo" onclick={prev}>
				<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
					<path d="M13 7H1M6 2L1 7l5 5" stroke="currentColor" stroke-width="1.5" />
				</svg>
			</button>
			<button class="lightbox__btn" aria-label="Next photo" onclick={next}>
				<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
					<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
				</svg>
			</button>
		</div>
	</div>
</div>

<style>
	.lightbox {
		position: fixed;
		inset: 0;
		z-index: 400;
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 16px;
		padding: 16px var(--gutter);
		background: rgba(10, 10, 10, 0.94);
		color: #fff;
		animation: fade-in 0.5s var(--ease-io) both;
	}

	.lightbox:focus {
		outline: none;
	}

	.lightbox__top,
	.lightbox__bottom {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
	}

	.lightbox__stage {
		position: relative;
		min-height: 0;
	}

	.lightbox__stage img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		animation: image-in 0.7s var(--ease-out) both;
	}

	.lightbox__nav {
		display: flex;
		gap: 8px;
	}

	.lightbox__btn {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: 50%;
		transition: border-color 0.3s;
	}

	.lightbox__btn:focus-visible {
		outline-color: #5aa9ff;
	}

	@media (hover: hover) {
		.lightbox__btn:hover {
			border-color: #fff;
		}
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}

	@keyframes image-in {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lightbox,
		.lightbox__stage img {
			animation-duration: 0.15s;
		}

		.lightbox__stage img {
			animation-name: fade-in;
		}
	}
</style>
