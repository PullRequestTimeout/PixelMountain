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

<section class="panel" aria-labelledby="domain">
	<div class="panel-head"><h2 id="domain" class="panel-title">Domain</h2></div>
	<div class="panel-body">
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
				<label for="domain-name">Find out who it's with, from public records</label>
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
	</div>
</section>

<style>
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
