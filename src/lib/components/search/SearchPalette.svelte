<script lang="ts">
	import { goto } from '$app/navigation';
	import { LayoutGrid, PanelRight, Search } from '@lucide/svelte';
	import { api, type SearchHit } from '#lib/api.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { CARD_META } from '../canvas/cardMeta.ts';

	let dialog: HTMLDialogElement | undefined = $state();
	let input: HTMLInputElement | undefined = $state();
	let query = $state('');
	let hits = $state<SearchHit[]>([]);
	let active = $state(0);
	let loading = $state(false);

	$effect(() => {
		if (!dialog) return;
		if (editorUi.searchOpen && !dialog.open) {
			dialog.showModal();
			input?.select();
		} else if (!editorUi.searchOpen && dialog.open) dialog.close();
	});

	$effect(() => {
		const q = query.trim();
		if (!q) {
			hits = [];
			return;
		}
		loading = true;
		const t = setTimeout(() => {
			api
				.search(projectStore.slug, q)
				.then((r) => {
					if (q === query.trim()) {
						hits = r;
						active = 0;
					}
				})
				.catch(() => (hits = []))
				.finally(() => (loading = false));
		}, 150);
		return () => clearTimeout(t);
	});

	async function open(hit: SearchHit) {
		editorUi.searchOpen = false;
		if (hit.cardId) editorUi.focusCardId = hit.cardId;
		if (hit.fieldKey) {
			editorUi.rightPanel = 'brief';
			editorUi.focusFieldKey = hit.fieldKey;
		}
		await goto(`/p/${projectStore.slug}/b/${hit.boardId}`);
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			active = Math.min(hits.length - 1, active + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			active = Math.max(0, active - 1);
		} else if (e.key === 'Enter' && hits[active]) {
			e.preventDefault();
			void open(hits[active]);
		}
	}

	function icon(hit: SearchHit) {
		if (hit.kind === 'field') return PanelRight;
		if (hit.kind === 'board') return LayoutGrid;
		return CARD_META[hit.kind].icon;
	}

	function label(hit: SearchHit) {
		if (hit.kind === 'field') return hit.label;
		if (hit.kind === 'board') return 'Board';
		return CARD_META[hit.kind].label;
	}
</script>

<dialog
	bind:this={dialog}
	class="palette"
	aria-label="Search"
	onclose={() => (editorUi.searchOpen = false)}
	onclick={(e) => e.target === dialog && (editorUi.searchOpen = false)}
>
	<div class="field">
		<Search size={17} />
		<input
			bind:this={input}
			bind:value={query}
			placeholder="Search everything in {projectStore.project?.name ?? 'this project'}…"
			onkeydown={onKeydown}
			aria-controls="search-results"
		/>
		<kbd>Esc</kbd>
	</div>
	{#if query.trim()}
		<ul id="search-results" role="listbox">
			{#each hits as hit, i (hit.boardId + (hit.cardId ?? hit.fieldKey ?? ''))}
				{@const Icon = icon(hit)}
				<li role="option" aria-selected={i === active}>
					<button
						type="button"
						class:active={i === active}
						onmouseenter={() => (active = i)}
						onclick={() => void open(hit)}
					>
						<span class="icon"><Icon size={15} /></span>
						<span class="text">
							<span class="where">{hit.where} · {label(hit)}</span>
							<span class="snippet">{hit.snippet}</span>
						</span>
					</button>
				</li>
			{:else}
				<li class="empty">{loading ? 'Searching…' : 'No matches'}</li>
			{/each}
		</ul>
	{/if}
</dialog>

<style>
	.palette {
		width: min(640px, calc(100vw - 32px));
		margin-top: 12vh;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: var(--text);
		box-shadow: var(--shadow-lg);
	}
	.palette::backdrop {
		background: rgb(10 10 12 / 0.3);
	}
	.field {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 14px;
		color: var(--text-muted);
	}
	input {
		flex: 1;
		height: 50px;
		border: 0;
		background: none;
		font-size: 16px;
		outline: none;
		color: var(--text);
	}
	kbd {
		font-family: inherit;
		font-size: 11px;
		padding: 2px 6px;
		border: 1px solid var(--border);
		border-radius: 4px;
	}
	ul {
		max-height: 50vh;
		overflow-y: auto;
		margin: 0;
		padding: 6px;
		border-top: 1px solid var(--border);
		list-style: none;
	}
	li button {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		width: 100%;
		padding: 8px 10px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		text-align: left;
		cursor: pointer;
	}
	li button.active {
		background: var(--accent-soft);
	}
	.icon {
		margin-top: 2px;
		color: var(--text-muted);
	}
	.text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.where {
		font-size: 12px;
		color: var(--text-muted);
	}
	.snippet {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.empty {
		padding: 14px;
		color: var(--text-muted);
		text-align: center;
	}
</style>
