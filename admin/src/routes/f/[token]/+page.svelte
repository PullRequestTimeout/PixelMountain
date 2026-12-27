<script lang="ts">
	import { untrack } from "svelte";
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
		finish: () => send({ do: "finish" }),
		...(untrack(() => data.recipient) && {
			sendLogin: async (question, login) => {
				// Loaded only when it's needed, to keep every other form quick to open
				const { sealCredential } = await import("#lib/vault.ts");
				await send({ do: "login", question, sealed: await sealCredential(data.recipient!, login) });
			}
		})
	};
</script>

<svelte:head>
	<title>{data.website ? "Your website" : "A few questions"} | Pixel Mountain</title>
</svelte:head>

<FormRunner
	name={data.name}
	questions={data.questions}
	saved={data.saved}
	known={data.known}
	finished={data.finished}
	website={data.website}
	{host}
/>
