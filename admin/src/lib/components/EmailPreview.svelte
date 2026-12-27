<script lang="ts">
	import { SIGN_OFF, type ClientEmail } from "#lib/forms/messages.ts";

	// An email to a client, word for word
	let { to, email }: { to: string; email: ClientEmail } = $props();
</script>

<div class="email">
	<p class="mute">To {to}</p>
	<p class="subject">{email.subject}</p>
	<p>{email.body}</p>
	<p>
		<span class="button">{email.button}<span class="visually-hidden">{" "}(button)</span></span>
	</p>
	<p class="sign">{SIGN_OFF}</p>
</div>

<style>
	.email {
		display: grid;
		gap: 12px;
		width: 100%;
		max-width: 560px;
		padding: 20px;
		background: var(--bg);
		border: 1px solid var(--line-strong);
		border-radius: 4px;
		font-size: 17px;
		overflow-wrap: anywhere;
	}

	.subject {
		font-weight: 600;
	}

	/* Looks like the email's button, but can't be pressed here */
	.button {
		display: inline-block;
		padding: 10px 18px;
		font-weight: 600;
		color: #fff;
		background: var(--brand);
		border-radius: 4px;
	}

	.sign {
		white-space: pre-line;
	}
</style>
