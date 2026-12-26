<script lang="ts">
	import { page } from "$app/state";
</script>

<svelte:head><title>{page.status} | Pixel Mountain Admin</title></svelte:head>

<h1 class="h2">{page.status === 404 ? "This isn't here" : "Something went wrong"}</h1>
<p>
	{page.status === 404
		? "It may have been deleted."
		: "The page couldn't load. Refresh it to try again."}
</p>
<p><a class="lnk" href="/">Back to Today</a></p>
