<script lang="ts">
	// An email to a client, exactly as it's sent
	let { to, subject, html }: { to: string; subject: string; html: string } = $props();

	let frame: HTMLIFrameElement;
	let height = $state(480);
	const fit = () => (height = frame.contentDocument?.body.offsetHeight || height);
</script>

<svelte:window onresize={fit} />

<div class="email">
	<p class="mute">To {to}</p>
	<p class="subject">{subject}</p>
	<!-- Scripts stay blocked. Being the same origin only lets it be measured -->
	<iframe
		bind:this={frame}
		title="The email"
		sandbox="allow-same-origin"
		srcdoc={html}
		style:height="{height}px"
		onload={fit}
	></iframe>
</div>

<style>
	.email {
		display: grid;
		gap: 8px;
		width: 100%;
		max-width: 640px;
		overflow-wrap: anywhere;
	}

	.subject {
		font-size: 17px;
		font-weight: 600;
	}

	iframe {
		display: block;
		width: 100%;
		margin-top: 8px;
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		box-sizing: content-box;
		max-width: calc(100% - 2px);
	}
</style>
