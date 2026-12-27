<script lang="ts" module>
	// What a site can be changed to: "about" is which one, and "more" is what's done with it
	export type Part = "about" | "more";
</script>

<script lang="ts">
	import SelectField from "./SelectField.svelte";

	interface Props {
		part: Part;
		clients: { id: string; name: string }[];
		url?: string;
		client_id?: string | null;
		repo?: string;
		send_reports?: boolean;
	}

	let { part, clients, url = "", client_id, repo = "", send_reports = false }: Props = $props();
</script>

{#if part === "about"}
	<div class="field">
		<label for="url">Address</label>
		<input
			id="url"
			name="url"
			value={url}
			placeholder="example.com"
			maxlength="300"
			inputmode="url"
			autocapitalize="none"
			autocomplete="off"
			spellcheck="false"
			required
		/>
	</div>
	<SelectField
		id="client"
		name="client_id"
		label="Client"
		options={Object.fromEntries(clients.map((c) => [c.id, c.name]))}
		value={client_id ?? ""}
		blank="None, it's mine"
	/>
{:else}
	<div class="field">
		<label for="repo">GitHub repository (optional)</label>
		<input
			id="repo"
			name="repo"
			value={repo}
			placeholder="owner/name"
			maxlength="300"
			autocapitalize="none"
			autocomplete="off"
			spellcheck="false"
			aria-describedby="repo-about"
		/>
		<p id="repo-about" class="mute">Used to look for packages with known vulnerabilities.</p>
	</div>
	<SelectField
		id="reports"
		name="send_reports"
		label="Write a monthly report for the client?"
		options={{ no: "No", yes: "Yes, for me to check and send" }}
		value={send_reports ? "yes" : "no"}
	/>
{/if}
