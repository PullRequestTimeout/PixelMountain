<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import CodeForm from "#lib/components/CodeForm.svelte";
	import Notifications from "#lib/components/Notifications.svelte";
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

<svelte:head><title>Settings | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Settings</h1>

<div class="columns">
	<div class="stack">
		<Notifications publicKey={data.pushKey} />
		<section class="panel" aria-labelledby="change">
			<div class="panel-head"><h2 id="change" class="panel-title">Change your password</h2></div>
			<div class="panel-body">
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
			</div>
		</section>
		<section class="panel" aria-labelledby="templates">
			<div class="panel-head"><h2 id="templates" class="panel-title">Email templates</h2></div>
			<div class="panel-body">
				<p>The words check-ins and other emails start with.</p>
				<a class="btn btn--line" href="/templates">Change the wording</a>
			</div>
		</section>
		<section class="panel" id="backups" aria-labelledby="backups-title">
			<div class="panel-head"><h2 id="backups-title" class="panel-title">Backups</h2></div>
			<div class="panel-body">
				<p>
					Supabase's free plan doesn't keep any. On your Mac, run <code>npm run backup</code> in the
					<code>admin</code> folder. It saves everything but client logins to
					<code>admin/backups</code>.
				</p>
			</div>
		</section>
	</div>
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
		<form class="everywhere" method="POST" action="/sign-out">
			<p>
				Something you don't recognise? Sign out everywhere, sign back in, then change your password.
			</p>
			<button class="btn btn--line" name="everywhere" value="yes">Sign out everywhere</button>
		</form>
	</section>
</div>

<style>
	.panel-body :global(form) {
		display: grid;
		justify-items: start;
		gap: 20px;
	}

	.panel-body :global(.field) {
		width: 100%;
	}

	.everywhere {
		display: grid;
		justify-items: start;
		gap: 16px;
		padding: 16px 0 12px;
		border-top: 1px solid var(--line);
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
