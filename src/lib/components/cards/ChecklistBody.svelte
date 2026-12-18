<script lang="ts">
	import type { ChecklistCard, ChecklistItem } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import ChecklistEditor from '../editors/ChecklistEditor.svelte';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: ChecklistCard; editing: boolean; ondone: () => void } =
		$props();

	const done = $derived(card.data.items.filter((i) => i.done).length);
	const update = (items: ChecklistItem[]) =>
		boardStore.updateData<ChecklistCard>(card.id, { items }, `checklist:${card.id}`);
</script>

{#if editing}
	<EditArea {ondone}>
		<input
			class="card-title"
			value={card.data.title ?? ''}
			placeholder="Checklist title (optional)"
			oninput={(e) =>
				boardStore.updateData<ChecklistCard>(
					card.id,
					{ title: e.currentTarget.value },
					`checklist:${card.id}`
				)}
		/>
		<ChecklistEditor items={card.data.items} onchange={update} />
	</EditArea>
{:else}
	<div class="head">
		{#if card.data.title}<span class="card-title">{card.data.title}</span>{/if}
		{#if card.data.items.length}<span class="progress">{done}/{card.data.items.length}</span>{/if}
	</div>
	<div class="nodrag">
		<ChecklistEditor items={card.data.items} editable={false} onchange={update} />
	</div>
{/if}

<style>
	.head {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.head .card-title {
		flex: 1;
	}
	.progress {
		margin-left: auto;
		color: var(--text-faint);
		font-size: 11.5px;
	}
	.nodrag {
		cursor: default;
	}
</style>
