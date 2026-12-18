<script lang="ts">
	import { columnChildren } from '#lib/model/columns.ts';
	import type { ColumnCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: ColumnCard; editing: boolean; ondone: () => void } =
		$props();

	const count = $derived(columnChildren(boardStore.doc.cards, card.id).length);
</script>

<div class="column" class:drop={boardStore.dropColumnId === card.id}>
	<div class="header">
		{#if editing}
			<EditArea {ondone}>
				<input
					class="card-title"
					value={card.data.title}
					placeholder="Column title"
					oninput={(e) =>
						boardStore.updateData<ColumnCard>(
							card.id,
							{ title: e.currentTarget.value },
							`column:${card.id}`
						)}
					onkeydown={(e) => e.key === 'Enter' && ondone()}
				/>
			</EditArea>
		{:else}
			<span class="card-title">{card.data.title || 'Column'}</span>
			<span class="count">{count}</span>
		{/if}
	</div>
	{#if count === 0}
		<div class="hint">Drag cards here</div>
	{/if}
</div>

<style>
	.column {
		display: flex;
		flex-direction: column;
		height: 100%;
		margin: -10px -12px;
		padding: 10px 12px;
		border-radius: 6px;
		transition: background 0.12s;
	}
	.column.drop {
		background: var(--accent-soft);
		outline: 2px dashed var(--accent);
		outline-offset: -4px;
	}
	.header {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-height: 26px;
	}
	.header :global(.edit-area) {
		flex: 1;
	}
	.header .card-title {
		flex: 1;
		margin: 0;
	}
	.count {
		color: var(--text-faint);
		font-size: 12px;
	}
	.hint {
		display: grid;
		flex: 1;
		place-items: center;
		color: var(--text-faint);
		font-size: 12.5px;
	}
</style>
