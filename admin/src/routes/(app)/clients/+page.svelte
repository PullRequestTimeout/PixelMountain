<script lang="ts">
	import { isActive, STAGES } from "#lib/projects.ts";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	let search = $state("");

	const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
	// Matches the business, its people and its projects
	const found = $derived(
		data.clients.filter((client) =>
			[client.name, ...client.contacts.map((c) => c.name), ...client.projects.map((p) => p.name)]
				.map(plain)
				.some((text) => text.includes(plain(search.trim())))
		)
	);

	type Client = (typeof data.clients)[number];
	const managed = ({ projects }: Client) => projects.some((p) => p.stage === "managed");
	const building = ({ projects }: Client) => projects.some(isActive);
	// Each client is in one group. A new project counts for more than looking after an old one
	const groups = $derived(
		[
			{ id: "progress", title: "In progress", clients: found.filter(building) },
			{
				id: "managed",
				title: "Management",
				clients: found.filter((c) => managed(c) && !building(c))
			},
			{
				id: "quiet",
				title: "No current projects",
				clients: found.filter((c) => !managed(c) && !building(c))
			}
		].filter((group) => group.clients.length)
	);
	const summary = ({ projects }: Client) =>
		projects
			.filter((p) => isActive(p) || p.stage === "managed")
			.map((p) => `${p.name} (${STAGES[p.stage].toLowerCase()})`)
			.join(", ");
</script>

<svelte:head><title>Clients | Pixel Mountain Admin</title></svelte:head>

<div class="top">
	<h1 class="page-title">Clients</h1>
	<a class="btn" href="/clients/new">Add client</a>
</div>

{#if data.clients.length}
	<div class="list">
		<div class="field">
			<label for="search">Search</label>
			<input id="search" type="search" autocomplete="off" bind:value={search} />
		</div>
		<p class="visually-hidden" role="status">
			{search.trim() ? `${found.length} found` : ""}
		</p>
		{#each groups as { id, title, clients } (id)}
			<section class="panel" aria-labelledby={id}>
				<div class="panel-head">
					<h2 {id} class="panel-title">{title}</h2>
					<span class="mute">{clients.length} {clients.length === 1 ? "client" : "clients"}</span>
				</div>
				<ul>
					{#each clients as client (client.id)}
						<li>
							<a href="/clients/{client.id}">
								<span class="name">{client.name}</span>
								<span>{client.contacts.find((c) => c.is_main)?.name ?? ""}</span>
								<span class="mute">{summary(client)}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p class="mute">Nobody matches "{search.trim()}".</p>
		{/each}
	</div>
{:else}
	<p class="lede mute">No clients yet.</p>
{/if}

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 24px;
	}

	.list {
		display: grid;
		gap: 24px;
	}

	.field {
		max-width: 420px;
	}

	li a {
		display: grid;
		gap: 2px 24px;
	}

	.name {
		font-size: 18px;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	@media (hover: hover) {
		a:hover .name {
			color: var(--link);
		}
	}

	@media (min-width: 900px) {
		li a {
			grid-template-columns: 1fr 1fr 1fr;
			align-items: baseline;
		}
	}
</style>
