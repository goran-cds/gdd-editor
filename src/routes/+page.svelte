<script lang="ts">
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';
</script>

<header class="topbar">
	<strong>GDD Editor</strong>
	<ThemeToggle />
</header>

<main>
	<h1>Projects</h1>
	<p class="muted">Your game design documents will appear here.</p>
</main>

<style>
	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: var(--topbar-h);
		padding: 0 16px;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
	main {
		max-width: 1100px;
		margin: 0 auto;
		padding: 32px 24px;
	}
</style>
