<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';

	interface Props {
		open: boolean;
		title: string;
		width?: string;
		onclose?: () => void;
		children: Snippet;
		actions?: Snippet;
	}

	let { open = $bindable(), title, width = '440px', onclose, children, actions }: Props = $props();

	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	function close() {
		open = false;
		onclose?.();
	}
</script>

<dialog
	bind:this={dialog}
	style:width
	onclose={() => open && close()}
	onclick={(e) => e.target === dialog && close()}
>
	{#if open}
		<header>
			<h2>{title}</h2>
			<button class="btn ghost icon" type="button" aria-label="Close" onclick={close}>
				<X size={16} />
			</button>
		</header>
		<div class="body">{@render children()}</div>
		{#if actions}<footer>{@render actions()}</footer>{/if}
	{/if}
</dialog>

<style>
	dialog {
		max-width: calc(100vw - 32px);
		padding: 0;
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: var(--text);
		box-shadow: var(--shadow-lg);
	}
	dialog::backdrop {
		background: rgb(10 10 12 / 0.35);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 14px 0 20px;
	}
	h2 {
		margin: 0;
		font-size: 16px;
	}
	.body {
		padding: 14px 20px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		padding: 0 20px 18px;
	}
</style>
