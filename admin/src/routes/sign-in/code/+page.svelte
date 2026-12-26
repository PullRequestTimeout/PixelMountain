<script lang="ts">
	import CodeForm from "#lib/components/CodeForm.svelte";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Enter your code | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Enter your code</h1>
<p>Open your authenticator app and enter the code for Pixel Mountain admin.</p>
<CodeForm problem={form?.problem} label="Sign in" focus />
<form method="POST" action="/sign-out"><button class="lnk">Use another account</button></form>
