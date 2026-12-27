<script lang="ts">
	import Icon from "#lib/components/Icon.svelte";

	// Nothing typed here is saved on the way. It's encrypted when they press Send
	interface Props {
		login: { username: string; password: string; note: string };
		// They've sent one already, which this would replace
		sent: boolean;
	}

	let { login = $bindable(), sent }: Props = $props();
	let shown = $state(false);
</script>

<p class="mute">
	{#if sent}You've sent this. You can send it again if something was wrong.{:else}
		It's locked on your device before it's sent, and only Jacob can open it.
	{/if}
</p>
<div class="fields">
	<div class="field">
		<label for="l-username">Username or email</label>
		<input
			id="l-username"
			bind:value={login.username}
			maxlength="200"
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
		/>
	</div>
	<div class="field">
		<label for="l-password">Password</label>
		<div class="password">
			<input
				id="l-password"
				type={shown ? "text" : "password"}
				bind:value={login.password}
				maxlength="200"
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
			/>
			<button
				type="button"
				aria-label="Show password"
				aria-pressed={shown}
				onclick={() => (shown = !shown)}
			>
				<Icon name={shown ? "hidden" : "visible"} size="22" />
			</button>
		</div>
	</div>
	<div class="field">
		<label for="l-note">Anything else, such as a PIN (optional)</label>
		<input
			id="l-note"
			bind:value={login.note}
			maxlength="300"
			autocomplete="off"
			spellcheck="false"
		/>
	</div>
</div>

<style>
	.fields {
		display: grid;
		gap: 20px;
	}

	.password {
		position: relative;
	}

	.password input {
		width: 100%;
		padding-right: 48px;
	}

	.password input::-ms-reveal {
		display: none;
	}

	.password button {
		position: absolute;
		right: 0;
		bottom: 0;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		color: var(--mute);
	}
</style>
