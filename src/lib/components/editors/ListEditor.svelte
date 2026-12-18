<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { tick } from 'svelte';

	interface Props {
		items: string[];
		ordered?: boolean;
		placeholder?: string;
		onchange: (items: string[]) => void;
	}
	let { items, ordered = false, placeholder = 'Item', onchange }: Props = $props();

	let listEl: HTMLOListElement | undefined = $state();

	async function focusItem(i: number) {
		await tick();
		const inputs = listEl?.querySelectorAll<HTMLInputElement>('input');
		const el = inputs?.[i];
		el?.focus();
		el?.setSelectionRange(el.value.length, el.value.length);
	}

	function set(i: number, value: string) {
		onchange(items.map((v, j) => (j === i ? value : v)));
	}

	function insert(at: number) {
		const next = [...items];
		next.splice(at, 0, '');
		onchange(next);
		void focusItem(at);
	}

	function remove(i: number) {
		onchange(items.filter((_, j) => j !== i));
		void focusItem(Math.max(0, i - 1));
	}

	function move(i: number, delta: number) {
		const j = i + delta;
		if (j < 0 || j >= items.length) return;
		const next = [...items];
		[next[i], next[j]] = [next[j], next[i]];
		onchange(next);
		void focusItem(j);
	}

	function onKeydown(e: KeyboardEvent, i: number) {
		const input = e.currentTarget as HTMLInputElement;
		if (e.key === 'Enter') {
			e.preventDefault();
			insert(i + 1);
		} else if (e.key === 'Backspace' && input.value === '' && items.length > 0) {
			e.preventDefault();
			remove(i);
		} else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
			e.preventDefault();
			move(i, e.key === 'ArrowUp' ? -1 : 1);
		} else if (e.key === 'ArrowDown' && i < items.length - 1) {
			e.preventDefault();
			void focusItem(i + 1);
		} else if (e.key === 'ArrowUp' && i > 0) {
			e.preventDefault();
			void focusItem(i - 1);
		}
	}
</script>

<ol class="list" class:ordered bind:this={listEl}>
	{#each items as item, i (i)}
		<li>
			<span class="marker">{ordered ? `${i + 1}.` : '•'}</span>
			<input
				class="item"
				value={item}
				{placeholder}
				oninput={(e) => set(i, e.currentTarget.value)}
				onkeydown={(e) => onKeydown(e, i)}
			/>
			<button type="button" class="remove" aria-label="Remove item" onclick={() => remove(i)}>
				<X size={13} />
			</button>
		</li>
	{/each}
</ol>
<button type="button" class="add" onclick={() => insert(items.length)}>
	<Plus size={13} /> Add item
</button>

<style>
	.list {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.marker {
		flex: none;
		min-width: 14px;
		color: var(--text-faint);
		font-size: 12px;
		text-align: right;
	}
	.item {
		flex: 1;
		min-width: 0;
		height: 26px;
		padding: 0 4px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
	}
	.item:hover {
		border-color: var(--border);
	}
	.item:focus {
		outline: none;
		border-color: var(--accent);
		background: var(--surface);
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
