<script lang="ts">
	import { LayoutGrid } from '@lucide/svelte';
	import type { BoardCard } from '#lib/model/types.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';

	let { card }: { card: BoardCard } = $props();

	const summary = $derived(projectStore.board(card.data.boardId));
	const title = $derived(summary?.title ?? card.data.title);
	const children = $derived(summary ? projectStore.childBoards(summary.id).length : 0);
</script>

<div class="board" class:missing={!summary}>
	<div class="tile"><LayoutGrid size={26} /></div>
	<div class="title">{title || 'Untitled board'}</div>
	<div class="meta">
		{#if summary}
			{summary.cardCount} card{summary.cardCount === 1 ? '' : 's'}{children
				? ` · ${children} board${children === 1 ? '' : 's'}`
				: ''}
		{:else}
			Board was deleted
		{/if}
	</div>
</div>

<style>
	.board {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 4px 0 2px;
		text-align: center;
		cursor: pointer;
	}
	.tile {
		display: grid;
		place-items: center;
		width: 64px;
		height: 64px;
		border-radius: 12px;
		background: linear-gradient(
			135deg,
			var(--accent),
			color-mix(in srgb, var(--accent) 60%, #9a6ce8)
		);
		color: #fff;
		box-shadow: var(--shadow-sm);
	}
	.missing .tile {
		background: var(--surface-2);
		color: var(--text-faint);
	}
	.title {
		margin-top: 4px;
		font-weight: 650;
		word-wrap: break-word;
		max-width: 100%;
	}
	.meta {
		color: var(--text-faint);
		font-size: 12px;
	}
</style>
