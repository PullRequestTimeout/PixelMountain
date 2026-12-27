<script lang="ts">
	import { formatDay, formatMoment, type DomainRecord } from "#lib/projects.ts";
	import ActionForm from "./ActionForm.svelte";

	// Who a client's domain is with, so they don't have to be asked
	let { domain }: { domain?: DomainRecord } = $props();

	const facts = $derived(
		domain && [
			["Registered with", domain.registrar],
			["Registration ends", domain.expires && formatDay(domain.expires)],
			["DNS", domain.dns],
			["Email", domain.email]
		]
	);
</script>

<section aria-labelledby="domain">
	<div>
		<h2 id="domain" class="title">Domain</h2>
		<p class="mute">Looks up who it's with from public records.</p>
	</div>
	{#if domain && facts}
		<div>
			<p class="name">{domain.name}</p>
			<dl>
				{#each facts as [label, value] (label)}
					<div>
						<dt class="mute">{label}</dt>
						<dd class={{ mute: !value }}>{value || "Not found"}</dd>
					</div>
				{/each}
			</dl>
			<p class="mute">Checked {formatMoment(domain.checked)}</p>
		</div>
	{/if}
	<ActionForm action="?/domain" button="Look it up" done="Found it" line>
		<div class="field">
			<label for="domain-name">Domain</label>
			<input
				id="domain-name"
				name="domain"
				defaultValue={domain?.name ?? ""}
				placeholder="example.ca"
				maxlength="300"
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
				required
			/>
		</div>
	</ActionForm>
</section>

<style>
	section {
		display: grid;
		gap: 24px;
		min-width: 0;
	}

	.field {
		max-width: 420px;
	}

	.name {
		font-size: 20px;
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 48px;
		margin-block: 12px;
	}

	dt {
		font-size: 15px;
	}

	dd {
		font-size: 18px;
		overflow-wrap: anywhere;
	}
</style>
