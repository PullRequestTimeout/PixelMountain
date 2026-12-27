<script lang="ts">
	import { toast } from "svelte-sonner";

	interface Props {
		text: string;
		// What it copies, such as "password"
		what: string;
	}

	let { text, what }: Props = $props();

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			toast.success("Copied");
		} catch {
			toast.error("Your browser didn't allow copying. Select it instead.");
		}
	}
</script>

<button type="button" class="lnk" onclick={copy}>
	Copy<span class="visually-hidden">{" "}{what}</span>
</button>
