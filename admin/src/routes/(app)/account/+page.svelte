<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import CodeForm from "#lib/components/CodeForm.svelte";
	import { describeActivity } from "#lib/projects.ts";
	import { TIME_ZONE } from "#lib/time.ts";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();

	const moment = (iso: string) =>
		new Intl.DateTimeFormat("en-CA", {
			dateStyle: "medium",
			timeStyle: "short",
			timeZone: TIME_ZONE
		}).format(new Date(iso));
</script>

<svelte:head><title>Sign-ins and password | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Sign-ins and password</h1>

<section class="panel" aria-labelledby="recent">
	<div class="panel-head"><h2 id="recent" class="panel-title">Recent activity</h2></div>
	<ul>
		{#each data.events as { id, device, created_at, ...event } (id)}
			<li>
				<span>{describeActivity(event)}{device ? ` (${device})` : ""}</span>
				<time class="mute" datetime={created_at}>{moment(created_at)}</time>
			</li>
		{:else}
			<li class="mute">Nothing yet.</li>
		{/each}
	</ul>
</section>

<section aria-labelledby="everywhere">
	<h2 id="everywhere" class="title">Something you don't recognise?</h2>
	<p>Sign out everywhere, sign back in, then change your password.</p>
	<form method="POST" action="/sign-out">
		<button class="btn" name="everywhere" value="yes">Sign out everywhere</button>
	</form>
</section>

<section aria-labelledby="change">
	<h2 id="change" class="title">Change your password</h2>
	{#if data.confirmed}
		<ActionForm action="?/password" button="Change password" done="Password changed" reset>
			<div class="field">
				<label for="new">New password, 12 characters or more</label>
				<input
					id="new"
					name="password"
					type="password"
					autocomplete="new-password"
					minlength="12"
					required
				/>
			</div>
			<div class="field">
				<label for="again">The same again</label>
				<input id="again" name="again" type="password" autocomplete="new-password" required />
			</div>
			<p class="mute">Your other devices will be signed out.</p>
		</ActionForm>
	{:else}
		<p>Enter a new code from your authenticator app first.</p>
		<CodeForm action="?/code" problem={form?.problem} label="Continue" />
	{/if}
</section>

<section id="backups" aria-labelledby="backups-title">
	<h2 id="backups-title" class="title">Backups</h2>
	<p>
		Supabase's free plan doesn't keep any. On your Mac, run <code>npm run backup</code> in the
		<code>admin</code> folder. It saves everything but client logins to <code>admin/backups</code>.
	</p>
</section>

<style>
	section:not(.panel) {
		display: grid;
		justify-items: start;
		gap: 20px;
		max-width: 560px;
		scroll-margin-top: 24px;
	}

	section :global(form) {
		display: grid;
		justify-items: start;
		gap: 20px;
		width: 100%;
	}

	section :global(.field) {
		width: 100%;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 24px;
	}

	code {
		font-family: inherit;
		font-weight: 600;
	}
</style>
