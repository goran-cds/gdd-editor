<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { tick } from 'svelte';
	import { newItemId } from '#lib/model/ids.ts';
	import type { ChecklistItem } from '#lib/model/types.ts';

	interface Props {
		items: ChecklistItem[];
		placeholder?: string;
		/** When false, only the checkboxes are interactive (text is read-only). */
		editable?: boolean;
		onchange: (items: ChecklistItem[]) => void;
	}
	let { items, placeholder = 'To do', editable = true, onchange }: Props = $props();

	let listEl: HTMLUListElement | undefined = $state();

	async function focusItem(i: number) {
		await tick();
		const el = listEl?.querySelectorAll<HTMLInputElement>('input.text')[i];
		el?.focus();
		el?.setSelectionRange(el.value.length, el.value.length);
	}

	const patch = (i: number, p: Partial<ChecklistItem>) =>
		onchange(items.map((it, j) => (j === i ? { ...it, ...p } : it)));

	function insert(at: number) {
		const next = [...items];
		next.splice(at, 0, { id: newItemId(), text: '', done: false });
		onchange(next);
		void focusItem(at);
	}

	function remove(i: number) {
		onchange(items.filter((_, j) => j !== i));
		void focusItem(Math.max(0, i - 1));
	}

	function onKeydown(e: KeyboardEvent, i: number) {
		const input = e.currentTarget as HTMLInputElement;
		if (e.key === 'Enter') {
			e.preventDefault();
			insert(i + 1);
		} else if (e.key === 'Backspace' && input.value === '') {
			e.preventDefault();
			remove(i);
		} else if (e.key === 'ArrowDown' && i < items.length - 1) {
			e.preventDefault();
			void focusItem(i + 1);
		} else if (e.key === 'ArrowUp' && i > 0) {
			e.preventDefault();
			void focusItem(i - 1);
		}
	}
</script>

<ul class="checklist" bind:this={listEl}>
	{#each items as item, i (item.id)}
		<li class:done={item.done}>
			<input
				type="checkbox"
				checked={item.done}
				aria-label="Done"
				onchange={(e) => patch(i, { done: e.currentTarget.checked })}
			/>
			{#if editable}
				<input
					class="text"
					value={item.text}
					{placeholder}
					oninput={(e) => patch(i, { text: e.currentTarget.value })}
					onkeydown={(e) => onKeydown(e, i)}
				/>
				<button type="button" class="remove" aria-label="Remove item" onclick={() => remove(i)}>
					<X size={13} />
				</button>
			{:else}
				<span class="text static" class:placeholder={!item.text}>{item.text || placeholder}</span>
			{/if}
		</li>
	{/each}
</ul>
{#if editable}
	<button type="button" class="add" onclick={() => insert(items.length)}>
		<Plus size={13} /> Add item
	</button>
{/if}

<style>
	.checklist {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 26px;
	}
	input[type='checkbox'] {
		flex: none;
		width: 15px;
		height: 15px;
		margin: 0;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.text {
		flex: 1;
		min-width: 0;
		height: 26px;
		padding: 0 4px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
	}
	.text.static {
		height: auto;
		padding: 2px 0;
		border: 0;
		word-wrap: break-word;
	}
	input.text:hover {
		border-color: var(--border);
	}
	input.text:focus {
		outline: none;
		border-color: var(--accent);
		background: var(--surface);
	}
	.text.placeholder {
		color: var(--text-faint);
		text-decoration: none !important;
	}
	li.done .text {
		color: var(--text-faint);
		text-decoration: line-through;
	}
	.remove {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-faint);
		cursor: pointer;
		opacity: 0;
	}
	li:hover .remove,
	.remove:focus-visible {
		opacity: 1;
	}
	.remove:hover {
		background: var(--surface-hover);
		color: var(--danger);
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-top: 2px;
		padding: 2px 4px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		font-size: 12px;
		cursor: pointer;
	}
	.add:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
</style>
