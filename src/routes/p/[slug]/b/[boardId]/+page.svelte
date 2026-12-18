<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { CircleHelp, Eye, ListTree, PanelRight, Redo2, Share, Undo2 } from '@lucide/svelte';
	import ShortcutsDialog from '#lib/components/layout/ShortcutsDialog.svelte';
	import ExportDialog from '#lib/components/export/ExportDialog.svelte';
	import BoardEditor from '#lib/components/canvas/BoardEditor.svelte';
	import Breadcrumbs from '#lib/components/layout/Breadcrumbs.svelte';
	import SaveIndicator from '#lib/components/layout/SaveIndicator.svelte';
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';
	import { briefProgress } from '#lib/model/brief.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let openedId = $state<string | null>(null);

	// Only section boards have a Brief; flag it while none of its questions are answered.
	const briefEmpty = $derived.by(() => {
		if (data.board.id !== data.board.sectionId) return false;
		const section = projectStore.section(data.board.sectionId);
		return !!section && briefProgress(section.kind, boardStore.doc.fields).filled === 0;
	});

	const panels = [
		{ id: 'brief', label: 'Brief', icon: PanelRight, shortcut: 'Ctrl+\\' },
		{ id: 'outline', label: 'Outline', icon: ListTree, shortcut: 'Ctrl+Shift+O' },
		{ id: 'preview', label: 'Preview', icon: Eye, shortcut: 'Ctrl+Shift+P' }
	] as const;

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
		{#each panels as panel (panel.id)}
			<button
				class="btn ghost"
				class:on={editorUi.rightPanel === panel.id}
				type="button"
				title={panel.id === 'brief' && briefEmpty
					? `Brief: no answers yet for this section (${panel.shortcut})`
					: `${panel.label} (${panel.shortcut})`}
				aria-pressed={editorUi.rightPanel === panel.id}
				onclick={() => editorUi.toggle(panel.id)}
			>
				<span class="icon-wrap">
					<panel.icon size={16} />
					{#if panel.id === 'brief' && briefEmpty}
						<span class="dot" aria-label="No answers yet"></span>
					{/if}
				</span>
				<span class="label">{panel.label}</span>
			</button>
		{/each}
		<button
			class="btn primary export"
			type="button"
			title="Export as Markdown (Ctrl+E)"
			onclick={() => (editorUi.exportOpen = true)}
		>
			<Share size={15} /> Export
		</button>
		<span class="sep"></span>
		<button
			class="btn ghost icon"
			type="button"
			title="Keyboard shortcuts (?)"
			aria-label="Keyboard shortcuts"
			onclick={() => (editorUi.shortcutsOpen = true)}
		>
			<CircleHelp size={17} />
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

<ExportDialog />
<ShortcutsDialog />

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
	.icon-wrap {
		position: relative;
		display: inline-flex;
	}
	.dot {
		position: absolute;
		top: -3px;
		right: -4px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--warning);
		box-shadow: 0 0 0 2px var(--surface);
	}
	.export {
		margin-left: 6px;
		height: 30px;
	}
	@media (max-width: 1100px) {
		.label {
			display: none;
		}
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
