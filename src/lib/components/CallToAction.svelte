<script lang="ts">
	import { openContact } from "$lib/stores/contact";
	import { reveal } from "$lib/actions/reveal";
</script>

<!-- Shown above the footer on every page that has one -->
<section class="site-cta wrap" aria-labelledby="site-cta-title">
	<div class="site-cta__inner rv" use:reveal>
		<div>
			<p class="label mute">Start a project</p>
			<h2 id="site-cta-title" class="section-display">We'd love to hear from you!</h2>
		</div>
		<button class="btn" aria-haspopup="dialog" onclick={() => openContact()}>
			Get in touch
			<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
				<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
			</svg>
		</button>
	</div>
</section>

<style>
	.site-cta {
		padding-block: clamp(64px, 9vw, 140px);
		border-top: 1px solid var(--line);
	}

	.site-cta__inner {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 32px;
	}

	h2 {
		max-width: 12ch;
		margin-top: 14px;
	}
</style>
