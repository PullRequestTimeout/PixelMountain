<script lang="ts">
	import FormRunner from "#lib/components/form/FormRunner.svelte";
	import type { FormHost } from "#lib/forms/types.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	async function send(body: object) {
		const response = await fetch(location.pathname, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body)
		});
		// Cancelled, expired or finished somewhere else. The page explains which
		if (response.status === 404 || response.status === 410) location.reload();
		if (!response.ok) throw new Error("Not saved");
	}

	const host: FormHost = {
		save: (question, { value, skipped }) => send({ do: "save", question, value, skipped }),
		passOn: (question, person) => send({ do: "pass", question, person }),
		finish: () => send({ do: "finish" })
	};
</script>

<svelte:head>
	<title>{data.website ? "Your website" : "A few questions"} | Pixel Mountain</title>
</svelte:head>

<FormRunner {...data} {host} />
