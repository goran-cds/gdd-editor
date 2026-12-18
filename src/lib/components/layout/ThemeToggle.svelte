<script lang="ts">
	import { Sun, Moon, Monitor } from '@lucide/svelte';
	import { theme } from '#lib/stores/theme.svelte.ts';

	const labels = { system: 'Theme: system', light: 'Theme: light', dark: 'Theme: dark' };
</script>

<button
	class="btn ghost icon"
	type="button"
	title={labels[theme.pref]}
	aria-label={labels[theme.pref]}
	onclick={() => theme.cycle()}
>
	{#if theme.pref === 'light'}
		<Sun size={18} />
	{:else if theme.pref === 'dark'}
		<Moon size={18} />
	{:else}
		<Monitor size={18} />
	{/if}
</button>
