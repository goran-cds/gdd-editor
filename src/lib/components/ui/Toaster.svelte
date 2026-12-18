<script lang="ts">
	import { toasts } from '#lib/stores/toasts.svelte.ts';
</script>

<div class="toaster" aria-live="polite">
	{#each toasts.items as t (t.id)}
		<button type="button" class="toast {t.kind}" onclick={() => toasts.dismiss(t.id)}>
			{t.message}
		</button>
	{/each}
</div>

<style>
	.toaster {
		position: fixed;
		bottom: 16px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 2000;
		display: flex;
		flex-direction: column;
		gap: 8px;
		align-items: center;
		pointer-events: none;
	}
	.toast {
		pointer-events: auto;
		max-width: 480px;
		padding: 9px 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow-lg);
		cursor: pointer;
		text-align: left;
	}
	.toast.error {
		border-color: var(--danger);
		color: var(--danger);
	}
	.toast.success {
		border-color: var(--success);
	}
</style>
