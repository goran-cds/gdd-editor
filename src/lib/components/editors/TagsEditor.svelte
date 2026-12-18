<script lang="ts">
	import { X } from '@lucide/svelte';

	interface Props {
		values: string[];
		suggestions?: string[];
		placeholder?: string;
		onchange: (values: string[]) => void;
	}
	let { values, suggestions = [], placeholder = 'Add…', onchange }: Props = $props();

	let draft = $state('');
	const listId = `tags-${Math.random().toString(36).slice(2, 8)}`;
	const available = $derived(
		suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
	);

	function add(raw: string) {
		const parts = raw
			.split(',')
			.map((p) => p.trim())
			.filter(Boolean);
		const next = [...values];
		for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p);
		if (next.length !== values.length) onchange(next);
		draft = '';
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ',') {
			e.preventDefault();
			add(draft);
		} else if (e.key === 'Backspace' && draft === '' && values.length) {
			onchange(values.slice(0, -1));
		}
	}
</script>

<div class="tags">
	{#each values as tag, i (tag)}
		<span class="tag">
			{tag}
			<button
				type="button"
				aria-label="Remove {tag}"
				onclick={() => onchange(values.filter((_, j) => j !== i))}
			>
				<X size={11} />
			</button>
		</span>
	{/each}
	<input
		bind:value={draft}
		list={listId}
		{placeholder}
		onkeydown={onKeydown}
		onchange={() => {
			// Picking a datalist suggestion fires change without Enter.
			if (suggestions.includes(draft)) add(draft);
		}}
		onblur={() => draft.trim() && add(draft)}
	/>
	<datalist id={listId}>
		{#each available as s (s)}<option value={s}></option>{/each}
	</datalist>
</div>

<style>
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
		align-items: center;
		min-height: 32px;
		padding: 4px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.tags:focus-within {
		border-color: var(--accent);
	}
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		height: 22px;
		padding: 0 4px 0 8px;
		border-radius: 11px;
		background: var(--accent-soft);
		color: var(--accent);
		font-size: 12px;
		font-weight: 500;
	}
	.tag button {
		display: grid;
		place-items: center;
		width: 16px;
		height: 16px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
	}
	.tag button:hover {
		background: rgb(0 0 0 / 0.1);
	}
	input {
		flex: 1;
		min-width: 80px;
		height: 22px;
		padding: 0 4px;
		border: 0;
		background: transparent;
		outline: none;
	}
</style>
