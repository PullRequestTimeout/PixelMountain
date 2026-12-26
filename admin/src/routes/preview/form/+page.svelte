<script lang="ts">
	import { page } from "$app/state";
	import FormRunner from "#lib/components/form/FormRunner.svelte";
	import type { FormHost } from "#lib/forms/types.ts";
	import { websiteIntake } from "#lib/forms/website-intake.ts";

	const { questions } = websiteIntake("trades");

	// Made-up details. Nothing is sent or kept
	const known = {
		name: "Sample Decks & Renos",
		phone: "(250) 555-0100",
		email: "sam@example.com",
		address: "123 Example St, Rossland",
		hours: "Mon to Fri, 8 to 4"
	};
	const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 200));
	// ?fail makes the first save fail, to see what a lost connection looks like
	let failing = page.url.searchParams.has("fail");
	const host: FormHost = {
		save: async () => {
			await pause();
			if (failing) {
				failing = false;
				throw new Error("Pretend the connection dropped");
			}
		},
		removeFile: pause,
		passOn: pause,
		finish: pause,
		upload: async (_, file) => {
			await pause();
			return { id: crypto.randomUUID(), name: file.name };
		}
	};
</script>

<svelte:head><title>Form preview | Pixel Mountain Admin</title></svelte:head>

<FormRunner name="Sam Sample" {questions} {known} {host} />
