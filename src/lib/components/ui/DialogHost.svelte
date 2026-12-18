<script lang="ts">
	import { dialogs } from '#lib/stores/dialogs.svelte.ts';
	import Modal from './Modal.svelte';

	let value = $state('');
	let open = $state(false);

	$effect(() => {
		const c = dialogs.current;
		open = c !== null;
		if (c) value = c.value;
	});

	function submit(e?: SubmitEvent) {
		e?.preventDefault();
		const c = dialogs.current;
		if (!c) return;
		dialogs.close(c.kind === 'prompt' ? value : true);
	}

	function select(node: HTMLInputElement) {
		requestAnimationFrame(() => {
			node.focus();
			node.select();
		});
	}
</script>

{#if dialogs.current}
	{@const c = dialogs.current}
	<Modal bind:open title={c.title} onclose={() => dialogs.close(null)}>
		<form id="dialog-host-form" onsubmit={submit}>
			{#if c.message}<p class="message">{c.message}</p>{/if}
			{#if c.kind === 'prompt'}
				<input class="input" bind:value placeholder={c.placeholder} use:select />
			{/if}
		</form>
		{#snippet actions()}
			<button class="btn" type="button" onclick={() => dialogs.close(null)}>Cancel</button>
			<button class="btn {c.danger ? 'danger' : 'primary'}" type="submit" form="dialog-host-form">
				{c.confirmLabel}
			</button>
		{/snippet}
	</Modal>
{/if}

<style>
	.message {
		margin: 0 0 10px;
		white-space: pre-line;
	}
</style>
