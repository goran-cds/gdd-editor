<script lang="ts">
	import { NodeResizer, type NodeProps } from '@xyflow/svelte';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import CardBody from '../cards/CardBody.svelte';
	import { CARD_COLOR_VALUES, CARD_META } from './cardMeta.ts';

	let { id, selected, dragging }: NodeProps = $props();

	const card = $derived(boardStore.card(id));
	const meta = $derived(card ? CARD_META[card.type] : null);
	const editing = $derived(boardStore.editingId === id);
	const tag = $derived(card?.color && card.color !== 'none' ? CARD_COLOR_VALUES[card.color] : null);

	let height = $state(0);

	// Keep the stored height in sync with the rendered height of auto-height cards
	// (used for reading-order export). Not an undoable change.
	$effect(() => {
		if (!card || !meta || meta.resize === 'both' || !height) return;
		const h = Math.round(height);
		if (Math.abs(card.h - h) > 1) boardStore.silent(() => (card.h = h));
	});

	function startEditing(e: MouseEvent) {
		if (!meta?.editable || editing) return;
		e.stopPropagation();
		boardStore.editingId = id;
	}
</script>

{#if card && meta}
	<NodeResizer
		isVisible={selected && !editing && meta.resize !== 'none'}
		minWidth={meta.minW}
		minHeight={meta.minH}
		keepAspectRatio={card.type === 'image'}
		resizeDirection={meta.resize === 'width' ? 'horizontal' : undefined}
		onResizeEnd={(_, p) =>
			boardStore.updateCard(id, {
				x: Math.round(p.x),
				y: Math.round(p.y),
				w: Math.round(p.width),
				...(meta.resize === 'both' ? { h: Math.round(p.height) } : {})
			})}
	/>
	<div
		class="card t-{card.type}"
		class:selected
		class:editing
		class:dragging
		class:fill={meta.resize === 'both'}
		style:--tag={tag}
		bind:clientHeight={height}
		ondblclick={startEditing}
		role="article"
		aria-label={meta.label}
	>
		{#if tag}<div class="tag"></div>{/if}
		<CardBody {card} {editing} ondone={() => (boardStore.editingId = null)} />
	</div>
{/if}

<style>
	.card {
		position: relative;
		width: 100%;
		padding: 10px 12px;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 6px;
		box-shadow: var(--shadow-sm);
		color: var(--text);
		font-size: 14px;
		line-height: 1.45;
		transition: box-shadow 0.12s;
	}
	.card.fill {
		height: 100%;
	}
	.card:hover {
		box-shadow: var(--shadow-md);
	}
	.card.selected {
		border-color: var(--accent);
		box-shadow:
			0 0 0 1px var(--accent),
			var(--shadow-md);
	}
	.card.dragging {
		box-shadow: var(--shadow-lg);
	}
	.card.editing {
		border-color: var(--accent);
		box-shadow:
			0 0 0 2px var(--accent-soft),
			var(--shadow-md);
	}
	.tag {
		position: absolute;
		top: -1px;
		left: -1px;
		bottom: -1px;
		width: 5px;
		border-radius: 6px 0 0 6px;
		background: var(--tag);
	}
	.card.t-heading {
		padding: 4px 6px;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}
	.card.t-heading:hover {
		border-color: var(--border);
	}
	.card.t-heading.selected,
	.card.t-heading.editing {
		border-color: var(--accent);
		box-shadow: none;
	}
	.card.t-image {
		padding: 0;
	}
	.card.t-image .tag {
		z-index: 1;
	}
	.card.t-heading .tag {
		width: 4px;
	}
</style>
