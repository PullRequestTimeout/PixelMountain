<script lang="ts">
	import ActionForm from "#lib/components/ActionForm.svelte";
	import SelectField from "#lib/components/SelectField.svelte";
	import { formatPhone } from "#lib/phone.ts";
	import { PACKAGES, STAGES } from "#lib/projects.ts";
</script>

<svelte:head><title>Add client | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">Add client</h1>
<div class="form">
	<ActionForm button="Add client" done="Client added">
		<fieldset class="panel">
			<legend class="panel-title">Client</legend>
			<div class="field">
				<label for="business">Business name</label>
				<input id="business" name="business" maxlength="200" autocomplete="off" required />
			</div>
			<div class="field">
				<label for="contact">Main contact</label>
				<input id="contact" name="contact" maxlength="200" autocomplete="off" required />
			</div>
			<div class="field">
				<label for="email">Email (optional)</label>
				<input id="email" name="email" type="email" maxlength="320" autocomplete="off" />
			</div>
			<div class="field">
				<label for="phone">Phone (optional)</label>
				<input
					id="phone"
					name="phone"
					type="tel"
					onchange={(e) => (e.currentTarget.value = formatPhone(e.currentTarget.value))}
					maxlength="40"
					autocomplete="off"
				/>
			</div>
		</fieldset>
		<fieldset class="panel">
			<legend class="panel-title">First project</legend>
			<div class="field">
				<label for="project">Project name</label>
				<input
					id="project"
					name="project"
					maxlength="200"
					value="Website"
					autocomplete="off"
					required
				/>
			</div>
			<SelectField
				id="package"
				name="package"
				label="Package"
				options={PACKAGES}
				blank="Choose one"
				required
			/>
			<SelectField id="stage" name="stage" label="Stage" options={STAGES} value="intake" />
		</fieldset>
	</ActionForm>
</div>

<style>
	.form {
		width: 100%;
		max-width: 640px;
	}

	fieldset {
		display: grid;
		gap: 20px;
		padding-block: 20px 28px;
	}

	/* Floated so it sits inside the panel rather than across its edge */
	legend {
		float: left;
		width: 100%;
	}
</style>
