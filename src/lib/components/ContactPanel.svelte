<script lang="ts">
	import Icon from "$lib/components/Icon.svelte";
	import { contact, openContact, closeContact, type ContactTopic } from "$lib/stores/contact";
	import { topics } from "$lib/content/contact";
	import { enhance } from "$app/forms";
	import { afterNavigate, replaceState } from "$app/navigation";
	import { page } from "$app/state";
	import { tick, untrack } from "svelte";

	// `package` isn't a field: it's set by a pricing button and sent hidden, so the email says which
	type Values = { name: string; email: string; message: string; topic: string; package: string };
	const emptyValues = (): Values => ({ name: "", email: "", message: "", topic: "", package: "" });

	let visible = $state(false);
	let closing = $state(false);
	let sent = $state(false);
	let sending = $state(false);
	let failed = $state(false);
	let errors: Record<string, string> = $state({});
	let values: Values = $state(emptyValues());

	let panel: HTMLElement | undefined = $state();
	let closeButton: HTMLButtonElement | undefined = $state();
	let trigger: HTMLElement | null = null;
	let closeTimer: ReturnType<typeof setTimeout>;

	const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
	// Everything outside the panel is made inert while it's open
	const background = () =>
		document.querySelectorAll<HTMLElement>(
			".navbar, main, .site-cta, .site-footer, .cookie-banner"
		);

	// The store can be opened from anywhere, so follow it rather than a local flag
	$effect(() => {
		const { open, topic, package: pkg } = $contact;
		untrack(() => {
			if (open) show(topic, pkg);
			else if (visible && !closing) hide();
		});
	});

	async function show(topic?: ContactTopic, pkg?: string) {
		clearTimeout(closeTimer);
		if (visible && !closing) return;
		trigger = document.activeElement as HTMLElement | null;
		closing = false;
		if (!sent) {
			if (topic) values.topic = topic;
			// Cleared when opened from anywhere but a pricing button
			values.package = pkg ?? "";
		}
		visible = true;
		document.documentElement.style.overflow = "hidden";
		background().forEach((el) => (el.inert = true));
		await tick();
		closeButton?.focus();
	}

	function hide() {
		closing = true;
		background().forEach((el) => (el.inert = false));
		document.documentElement.style.overflow = "";
		closeTimer = setTimeout(
			() => {
				visible = false;
				closing = false;
				// A trigger inside the mobile drawer is gone once the drawer closes
				const target = trigger?.isConnected
					? trigger
					: document.querySelector<HTMLElement>(".navbar .hamburger");
				target?.focus();
			},
			reduceMotion() ? 150 : 450
		);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === "Escape") {
			event.preventDefault();
			closeContact();
		}
		if (event.key !== "Tab" || !panel) return;
		// Keep focus inside the panel
		const focusable = panel.querySelectorAll<HTMLElement>(
			'a[href], button:not([disabled]), input:not([type="hidden"]):not([tabindex="-1"]), select, textarea'
		);
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	}

	async function sendAnother() {
		sent = false;
		values = emptyValues();
		await tick();
		panel?.querySelector<HTMLElement>("#contact-name")?.focus();
	}

	// Same rules and messages as the contact action, so errors show without a round trip
	const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	const rules: Record<string, (v: Values) => string> = {
		name: (v) => (v.name.trim() ? "" : "Please add your name."),
		email: (v) => (EMAIL_PATTERN.test(v.email.trim()) ? "" : "Please add a valid email address."),
		message: (v) => (v.message.trim() ? "" : "Please add a message.")
	};

	function validate() {
		const found: Record<string, string> = {};
		for (const [field, rule] of Object.entries(rules)) {
			const error = rule(values);
			if (error) found[field] = error;
		}
		return found;
	}

	// Once a field has an error, it clears as soon as the field is fixed
	function recheck(field: string) {
		if (!errors[field]) return;
		const error = rules[field](values);
		errors = error ? { ...errors, [field]: error } : Object.fromEntries(
			Object.entries(errors).filter(([key]) => key !== field)
		);
	}

	const errorCount = $derived(Object.keys(errors).length);

	async function focusFirstError() {
		await tick();
		panel?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
	}

	let sentTitle: HTMLElement | undefined = $state();

	// Old /contact links redirect to ?contact, which opens the panel on any page.
	// A no-JavaScript submit comes back as ?contact=sent, and a failed one renders "/" with form data.
	afterNavigate(() => {
		const param = page.url.searchParams.get("contact");
		const result = page.form?.contact;
		if (result?.values) {
			values = { ...emptyValues(), ...result.values };
			errors = result.errors ?? {};
			failed = !!result.failed;
			openContact();
		}
		if (param === null) return;
		if (param === "sent") sent = true;
		openContact();
		const url = new URL(page.url);
		url.searchParams.delete("contact");
		replaceState(url, page.state);
	});
</script>

{#if visible}
	<div class="contact" class:closing role="presentation" onkeydown={handleKeydown}>
		<button
			class="contact__scrim"
			tabindex="-1"
			aria-label="Close contact panel"
			onclick={closeContact}
		></button>
		<div
			class="contact__panel"
			bind:this={panel}
			role="dialog"
			aria-modal="true"
			aria-labelledby="contact-title"
		>
			<div class="contact__top rise" style="--i: 0">
				<p class="label mute">Contact — start a project</p>
				<button
					class="contact__close"
					bind:this={closeButton}
					aria-label="Close"
					onclick={closeContact}
				>
					<Icon name="close" color="currentColor" size="20" />
				</button>
			</div>

			<h2 class="contact__title rise" id="contact-title" style="--i: 1">
				We'd love to hear from you!
			</h2>

			<!-- Same style as the footer's socials; icons inside the links share the hover colour -->
			<div class="contact__links rise" style="--i: 2">
				<a class="contact__link" href="mailto:hello@pixelmountain.ca">
					<Icon name="mail" color="currentColor" size="16" />hello@pixelmountain.ca
				</a>
				<a class="contact__link" href="https://www.instagram.com/pixelmountaincreative/">
					<Icon name="insta" color="currentColor" size="16" />@pixelmountaincreative
				</a>
			</div>

			<!-- Always in the page, so screen readers announce the change when it fills -->
			<p class="visually-hidden" role="status">{sent ? "Thanks, message received." : ""}</p>

			{#if sent}
				<div class="contact__sent">
					<p class="contact__sent-title" tabindex="-1" bind:this={sentTitle}>
						Thanks — message received.
					</p>
					<p class="mute">[EXPECTED REPLY TIME]</p>
					<button class="lnk" onclick={sendAnother}>Send another</button>
				</div>
			{:else}
				<form
					class="contact__form rise"
					style="--i: 3"
					method="post"
					action="/?/contact"
					novalidate
					use:enhance={({ formData, cancel }) => {
						errors = validate();
						if (errorCount) {
							cancel();
							focusFirstError();
							return;
						}
						formData.set("page", page.url.pathname);
						sending = true;
						failed = false;
						return async ({ result }) => {
							sending = false;
							if (result.type === "success") {
								sent = true;
								errors = {};
								// The form (and the focused button) is gone, so move focus to the thanks
								await tick();
								sentTitle?.focus();
							} else if (result.type === "failure") {
								const data = result.data?.contact as {
									errors?: Record<string, string>;
									failed?: boolean;
								};
								errors = data?.errors ?? {};
								failed = !!data?.failed;
								focusFirstError();
							} else {
								failed = true;
							}
						};
					}}
				>
					<!-- Honeypot: hidden from people, bots tend to fill it in. The name and label are
						 deliberately unusual so browser autofill doesn't fill it and drop a real message -->
					<div class="contact__hp" aria-hidden="true">
						<label for="contact-hp">Leave this empty</label>
						<input
							id="contact-hp"
							type="text"
							name="contact_url_2"
							tabindex="-1"
							autocomplete="off"
						/>
					</div>
					<input type="hidden" name="page" value={page.url.pathname} />
					<input type="hidden" name="package" value={values.package} />

					<div class="contact__field">
						<label class="label mute" for="contact-name"
							>Name<span class="contact__req" aria-hidden="true">*</span></label
						>
						<input
							id="contact-name"
							name="name"
							autocomplete="name"
							required
							bind:value={values.name}
							oninput={() => recheck("name")}
							aria-invalid={errors.name ? "true" : undefined}
							aria-describedby={errors.name ? "contact-name-error" : undefined}
						/>
						{#if errors.name}<p class="contact__error" id="contact-name-error">
								{errors.name}
							</p>{/if}
					</div>

					<div class="contact__field">
						<label class="label mute" for="contact-email"
							>Email<span class="contact__req" aria-hidden="true">*</span></label
						>
						<input
							id="contact-email"
							name="email"
							type="email"
							autocomplete="email"
							required
							bind:value={values.email}
							oninput={() => recheck("email")}
							aria-invalid={errors.email ? "true" : undefined}
							aria-describedby={errors.email ? "contact-email-error" : undefined}
						/>
						{#if errors.email}
							<p class="contact__error" id="contact-email-error">{errors.email}</p>
						{/if}
					</div>

					<div class="contact__field">
						<label class="label mute" for="contact-topic">What can we help with?</label>
						<select id="contact-topic" name="topic" bind:value={values.topic}>
							<option value="">Choose a topic</option>
							{#each Object.entries(topics) as [key, label]}
								<option value={key}>{label}</option>
							{/each}
						</select>
					</div>

					<div class="contact__field">
						<label class="label mute" for="contact-message"
							>Message<span class="contact__req" aria-hidden="true">*</span></label
						>
						<textarea
							id="contact-message"
							name="message"
							rows="3"
							required
							bind:value={values.message}
							oninput={() => recheck("message")}
							aria-invalid={errors.message ? "true" : undefined}
							aria-describedby={errors.message ? "contact-message-error" : undefined}></textarea>
						{#if errors.message}
							<p class="contact__error" id="contact-message-error">{errors.message}</p>
						{/if}
					</div>

					<div class="contact__submit">
						<div class="contact__submit-row">
							<button class="btn" type="submit" disabled={sending}>
								{sending ? "Sending…" : "Send message"}
								<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
									<path d="M1 7h12M8 2l5 5-5 5" stroke="currentColor" stroke-width="1.5" />
								</svg>
							</button>
							<p class="label mute"><span class="contact__req" aria-hidden="true">*</span> Required</p>
						</div>
						{#if errorCount}
							<p class="contact__error" role="alert">
								{errorCount === 1
									? "1 field needs attention."
									: `${errorCount} fields need attention.`}
							</p>
						{/if}
						{#if failed}
							<p class="contact__error" role="alert">
								Something went wrong sending that. Please try again, or email us directly.
							</p>
						{/if}
					</div>
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.contact {
		position: fixed;
		inset: 0;
		z-index: 300;
	}

	.contact__scrim {
		position: absolute;
		inset: 0;
		width: 100%;
		background: rgba(0, 0, 0, 0.55);
		cursor: pointer;
		animation: fade-in 0.5s var(--ease-io) both;
	}

	.contact__panel {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;
		width: min(560px, 100%);
		padding: 24px 36px 24px;
		overflow-y: auto;
		overscroll-behavior: contain;
		background: var(--bg);
		color: var(--ink);
		border-left: 1px solid var(--line);
		box-shadow: -40px 0 80px -40px rgba(0, 0, 0, 0.5);
		animation: slide-in 0.8s var(--ease-out) both;
	}

	.closing .contact__scrim {
		animation: fade-out 0.45s var(--ease-io) both;
	}

	.closing .contact__panel {
		animation: slide-out 0.45s var(--ease-io) both;
	}

	.rise {
		animation: rise 0.9s var(--ease-out) both;
		animation-delay: calc(0.2s + var(--i, 0) * 70ms);
	}

	@keyframes slide-in {
		from {
			transform: translateX(100%);
		}
	}

	@keyframes slide-out {
		to {
			transform: translateX(100%);
		}
	}

	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}

	@keyframes fade-out {
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.contact__panel,
		.rise {
			animation: fade-in 0.15s linear both;
		}

		.contact__scrim {
			animation-duration: 0.15s;
		}

		.closing .contact__panel,
		.closing .contact__scrim {
			animation: fade-out 0.15s linear both;
		}
	}

	.contact__top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
	}

	.contact__close {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid var(--line-strong);
		border-radius: 50%;
		transition:
			transform 0.6s var(--ease-out),
			border-color 0.3s;
	}

	/* Pulled up under the label (the close button makes the top row tall) and pushed off the links */
	.contact__title {
		margin-top: -10px;
		font-size: clamp(32px, 3.4vw, 46px);
		letter-spacing: -0.045em;
		line-height: 1;
	}

	.contact__links {
		margin-top: 16px;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 24px;
	}

	.contact__link {
		display: flex;
		align-items: center;
		gap: 10px;
		font-weight: 500;
		transition: color 0.3s;
	}

	@media (hover: hover) {
		.contact__close:hover {
			transform: rotate(90deg);
			border-color: var(--ink);
		}

		.contact__link:hover {
			color: var(--link);
		}
	}

	.contact__form,
	.contact__sent {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.contact__sent {
		gap: 18px;
		padding: 28px 0;
		animation: rise 0.9s var(--ease-out) both;
	}

	.contact__sent-title {
		font-size: 26px;
		font-weight: 500;
		letter-spacing: -0.03em;
	}

	.contact__sent .lnk {
		align-self: flex-start;
	}

	.contact__field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		border: 0;
	}

	.contact__field input,
	.contact__field textarea,
	.contact__field select {
		min-height: 44px;
		padding: 8px 0;
		font-size: 17px;
		color: var(--ink);
		background: transparent;
		border: 0;
		border-bottom: 1px solid var(--line-strong);
		border-radius: 0;
		transition: border-color 0.3s;
	}

	.contact__field select option {
		background: var(--bg);
	}

	.contact__field textarea {
		min-height: 72px;
		resize: vertical;
	}

	.contact__field input:focus,
	.contact__field textarea:focus,
	.contact__field select:focus {
		border-color: var(--accent);
		outline: none;
	}

	.contact__field input:focus-visible,
	.contact__field textarea:focus-visible,
	.contact__field select:focus-visible {
		box-shadow: 0 1px 0 0 var(--accent);
	}

	.contact__field [aria-invalid="true"] {
		border-color: #e5484d;
	}

	.contact__error {
		font-size: 14px;
		color: var(--ink-2);
	}

	.contact__error::before {
		content: "";
		display: inline-block;
		width: 7px;
		height: 7px;
		margin-right: 8px;
		border-radius: 2px;
		background: #e5484d;
		vertical-align: 1px;
	}

	.contact__submit {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}

	.contact__submit-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 20px;
	}

	/* Brand blue, at the weight of the label it sits in */
	.contact__req {
		margin-left: 3px;
		color: var(--accent);
	}

	.contact__submit .btn:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.contact__hp {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}

	@media (max-width: 720px) {
		.contact__panel {
			padding: 16px var(--gutter) 20px;
		}
	}
</style>
