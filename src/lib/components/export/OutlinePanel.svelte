<script lang="ts">
	import { Eye, EyeOff, GitFork, GripVertical, ListRestart, PanelRight } from '@lucide/svelte';
	import { briefProgress } from '#lib/model/brief.ts';
	import { columnChildren } from '#lib/model/columns.ts';
	import type { Card } from '#lib/model/types.ts';
	import { cardLabel } from '#lib/export/mermaid.ts';
	import { exportOrder } from '#lib/export/ordering.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { CARD_META } from '../canvas/cardMeta.ts';

	const outline = $derived(boardStore.doc.outline);
	const excluded = $derived(new Set(outline.excluded));
	/** All top-level cards in export order, excluded ones kept in place (greyed out). */
	const items = $derived(exportOrder(boardStore.doc.cards, { order: outline.order, excluded: [] }));
	const isRoot = $derived(boardStore.id === boardStore.sectionId);
	const section = $derived(projectStore.section(boardStore.sectionId));
	const progress = $derived(
		section ? briefProgress(section.kind, boardStore.doc.fields) : { filled: 0, total: 0 }
	);
	const custom = $derived(outline.order.length > 0);
	const title = (c: Card) => cardLabel(c, (id) => projectStore.board(id)?.title);

	function toggleExcluded(id: string) {
		boardStore.change((d) => {
			d.outline.excluded = d.outline.excluded.includes(id)
				? d.outline.excluded.filter((x) => x !== id)
				: [...d.outline.excluded, id];
		});
	}

	function reset() {
		boardStore.change((d) => {
			d.outline.order = [];
		});
	}

	/* ------------------------------------------------- pointer reorder ---- */

	let listEl: HTMLOListElement | undefined = $state();
	let dragId = $state<string | null>(null);
	let dropIndex = $state<number | null>(null);

	function onPointerDown(e: PointerEvent, id: string) {
		if (e.button !== 0) return;
		e.preventDefault();
		dragId = id;
		const move = (ev: PointerEvent) => {
			const rows = [...(listEl?.querySelectorAll<HTMLElement>(':scope > li[data-index]') ?? [])];
			let index = rows.length;
			for (const row of rows) {
				const r = row.getBoundingClientRect();
				if (ev.clientY < r.top + r.height / 2) {
					index = Number(row.dataset.index);
					break;
				}
			}
			dropIndex = index;
		};
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			if (dragId && dropIndex !== null) {
				const ids = items.map((c) => c.id);
				const from = ids.indexOf(dragId);
				let to = dropIndex;
				if (from < to) to--;
				if (from !== to) {
					ids.splice(to, 0, ...ids.splice(from, 1));
					boardStore.change((d) => {
						d.outline.order = ids;
					});
				}
			}
			dragId = null;
			dropIndex = null;
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	}
</script>

<div class="outline">
	<div class="bar">
		<p class="muted">
			{custom ? 'Custom order' : 'Reading order'} · drag to reorder, eye to leave out of the export.
		</p>
		{#if custom}
			<button type="button" class="btn ghost small" onclick={reset} title="Back to reading order">
				<ListRestart size={14} /> Reset
			</button>
		{/if}
	</div>

	<ol class="list" bind:this={listEl}>
		{#if isRoot}
			<li>
				<button
					type="button"
					class="fixed brief"
					title="Open the Brief. Its answers always come first in this section."
					onclick={() => (editorUi.rightPanel = 'brief')}
				>
					<PanelRight size={14} />
					<span>Brief</span>
					<span class="count">{progress.filled} of {progress.total} answered</span>
				</button>
			</li>
		{/if}
		{#if boardStore.doc.edges.length}
			<li class="fixed"><GitFork size={14} /> Arrows diagram</li>
		{/if}
		{#each items as card, i (card.id)}
			{@const meta = CARD_META[card.type]}
			<li
				data-index={i}
				class:excluded={excluded.has(card.id)}
				class:dragging={dragId === card.id}
				class:drop-before={dropIndex === i && dragId !== card.id}
			>
				<div class="row">
					<span
						class="grip"
						role="button"
						tabindex="-1"
						aria-label="Drag to reorder"
						onpointerdown={(e) => onPointerDown(e, card.id)}
					>
						<GripVertical size={14} />
					</span>
					<meta.icon size={14} />
					<button type="button" class="label" onclick={() => (editorUi.focusCardId = card.id)}>
						{title(card)}
					</button>
					<button
						type="button"
						class="eye"
						title={excluded.has(card.id) ? 'Include in export' : 'Leave out of export'}
						aria-label={excluded.has(card.id) ? 'Include in export' : 'Leave out of export'}
						onclick={() => toggleExcluded(card.id)}
					>
						{#if excluded.has(card.id)}<EyeOff size={14} />{:else}<Eye size={14} />{/if}
					</button>
				</div>
				{#if card.type === 'column'}
					<ol class="children">
						{#each columnChildren(boardStore.doc.cards, card.id) as child (child.id)}
							{@const cm = CARD_META[child.type]}
							<li class:excluded={excluded.has(child.id)}>
								<div class="row">
									<cm.icon size={13} />
									<button
										type="button"
										class="label"
										onclick={() => (editorUi.focusCardId = child.id)}
									>
										{title(child)}
									</button>
									<button
										type="button"
										class="eye"
										aria-label={excluded.has(child.id)
											? 'Include in export'
											: 'Leave out of export'}
										onclick={() => toggleExcluded(child.id)}
									>
										{#if excluded.has(child.id)}<EyeOff size={13} />{:else}<Eye size={13} />{/if}
									</button>
								</div>
							</li>
						{/each}
					</ol>
				{/if}
			</li>
		{:else}
			<li class="empty muted">No cards on this board yet.</li>
		{/each}
		<li class="tail" class:drop-before={dropIndex === items.length}></li>
	</ol>
</div>

<style>
	.outline {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px 6px 18px;
	}
	.bar p {
		flex: 1;
		margin: 0;
		font-size: 12px;
	}
	.small {
		height: 26px;
		padding: 0 8px;
		font-size: 12px;
	}
	.list {
		flex: 1;
		overflow-y: auto;
		margin: 0;
		padding: 4px 10px 30px;
		list-style: none;
	}
	li {
		position: relative;
	}
	li.drop-before::before {
		content: '';
		position: absolute;
		top: -1px;
		left: 6px;
		right: 6px;
		height: 2px;
		background: var(--accent);
		border-radius: 1px;
	}
	.fixed {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 30px;
		padding: 0 8px 0 30px;
		color: var(--text-faint);
		font-size: 13px;
	}
	.fixed.brief {
		width: 100%;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--text-muted);
		text-align: left;
		cursor: pointer;
	}
	.fixed.brief:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.fixed.brief .count {
		margin-left: auto;
		color: var(--text-faint);
		font-size: 11.5px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 32px;
		padding: 0 4px;
		border-radius: var(--radius);
		color: var(--text-muted);
	}
	.row:hover {
		background: var(--surface-hover);
	}
	li.dragging > .row {
		opacity: 0.4;
	}
	li.excluded > .row .label {
		color: var(--text-faint);
		text-decoration: line-through;
	}
	.grip {
		display: grid;
		place-items: center;
		width: 18px;
		cursor: grab;
		color: var(--text-faint);
		touch-action: none;
	}
	.label {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--text);
		text-align: left;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
	}
	.eye {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-faint);
		cursor: pointer;
	}
	.eye:hover {
		background: var(--border);
		color: var(--text);
	}
	.children {
		margin: 0;
		padding: 0 0 0 30px;
		list-style: none;
	}
	.children .row {
		height: 28px;
		font-size: 13px;
	}
	.empty {
		padding: 12px 8px;
		font-size: 13px;
	}
	.tail {
		height: 8px;
	}
</style>
