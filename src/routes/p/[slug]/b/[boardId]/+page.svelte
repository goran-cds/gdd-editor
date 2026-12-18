<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { PanelRight, Redo2, Undo2 } from '@lucide/svelte';
	import BoardEditor from '#lib/components/canvas/BoardEditor.svelte';
	import Breadcrumbs from '#lib/components/layout/Breadcrumbs.svelte';
	import SaveIndicator from '#lib/components/layout/SaveIndicator.svelte';
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let openedId = $state<string | null>(null);

	// Open the board in the store whenever the route's board changes (flushes the previous one).
	$effect(() => {
		const board = data.board;
		const slug = data.slug;
		void boardStore.open(slug, board).then(() => (openedId = board.id));
	});

	beforeNavigate(() => {
		void boardStore.flush();
	});

	function onBeforeUnload(e: BeforeUnloadEvent) {
		if (boardStore.hasUnsavedChanges) {
			void boardStore.flush();
			e.preventDefault();
		}
	}
</script>

<svelte:window
	onbeforeunload={onBeforeUnload}
	onvisibilitychange={() => document.visibilityState === 'hidden' && void boardStore.flush()}
/>

<header class="topbar">
	<Breadcrumbs boardId={data.board.id} />
	<div class="actions">
		<SaveIndicator />
		<span class="sep"></span>
		<button
			class="btn ghost icon"
			type="button"
			title="Undo (Ctrl+Z)"
			aria-label="Undo"
			disabled={!boardStore.canUndo}
			onclick={() => boardStore.undo()}
		>
			<Undo2 size={17} />
		</button>
		<button
			class="btn ghost icon"
			type="button"
			title="Redo (Ctrl+Shift+Z)"
			aria-label="Redo"
			disabled={!boardStore.canRedo}
			onclick={() => boardStore.redo()}
		>
			<Redo2 size={17} />
		</button>
		<span class="sep"></span>
		<button
			class="btn ghost"
			class:on={editorUi.briefOpen}
			type="button"
			title="Toggle brief panel (Ctrl+\)"
			aria-pressed={editorUi.briefOpen}
			onclick={() => editorUi.toggle('briefOpen')}
		>
			<PanelRight size={17} /> Brief
		</button>
		<ThemeToggle />
	</div>
</header>

{#if editorUi.saveStatus === 'conflict'}
	<div class="banner" role="alert">
		{editorUi.saveError}
		<button class="btn" type="button" onclick={() => location.reload()}>Reload</button>
	</div>
{/if}

{#if openedId === data.board.id}
	{#key data.board.id}
		<BoardEditor />
	{/key}
{/if}

<style>
	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		height: var(--topbar-h);
		padding: 0 10px 0 12px;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
		flex-shrink: 0;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.btn.on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.sep {
		width: 1px;
		height: 20px;
		margin: 0 6px;
		background: var(--border);
	}
	.banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 8px 12px;
		background: var(--danger-soft);
		color: var(--danger);
		border-bottom: 1px solid var(--border);
	}
</style>
