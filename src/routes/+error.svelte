<script lang="ts">
	import { page } from '$app/state';
</script>

<main>
	<h1>{page.status}</h1>
	<p class="muted">{page.error?.message ?? 'Something went wrong.'}</p>
	<a class="btn" href="/">Back to all games</a>
</main>

<style>
	main {
		max-width: 520px;
		margin: 15vh auto;
		padding: 0 24px;
		text-align: center;
	}
	h1 {
		font-size: 48px;
	}
</style>
