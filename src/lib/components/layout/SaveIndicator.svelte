<script lang="ts">
	import { Check, CircleAlert, LoaderCircle } from '@lucide/svelte';
	import { editorUi } from '#lib/stores/editor.svelte.ts';

	const labels = {
		saved: 'Saved',
		saving: 'Saving…',
		unsaved: 'Unsaved changes',
		error: 'Not saved',
		conflict: 'Changed elsewhere'
	};
</script>

<span
	class="status {editorUi.saveStatus}"
	title={editorUi.saveError ?? labels[editorUi.saveStatus]}
	aria-live="polite"
>
	{#if editorUi.saveStatus === 'saved'}
		<Check size={14} />
	{:else if editorUi.saveStatus === 'error' || editorUi.saveStatus === 'conflict'}
		<CircleAlert size={14} />
	{:else}
		<LoaderCircle size={14} class="spin" />
	{/if}
	{labels[editorUi.saveStatus]}
</span>

<style>
	.status {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 12px;
		color: var(--text-faint);
		white-space: nowrap;
	}
	.status.error,
	.status.conflict {
		color: var(--danger);
	}
	.status :global(.spin) {
		animation: spin 1s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
