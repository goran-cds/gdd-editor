<script lang="ts">
	import { X } from '@lucide/svelte';
	import { editorUi, type RightPanel } from '#lib/stores/editor.svelte.ts';
	import OutlinePanel from '../export/OutlinePanel.svelte';
	import PreviewPane from '../export/PreviewPane.svelte';
	import BriefPanel from '../fields/BriefPanel.svelte';

	const tabs: { id: RightPanel; label: string; shortcut: string }[] = [
		{ id: 'brief', label: 'Brief', shortcut: 'Ctrl+\\' },
		{ id: 'outline', label: 'Outline', shortcut: 'Ctrl+Shift+O' },
		{ id: 'preview', label: 'Preview', shortcut: 'Ctrl+Shift+P' }
	];

	let width = $state(Number(localStorage.getItem('gdd-dock-width')) || 380);

	function startResize(e: PointerEvent) {
		e.preventDefault();
		const startX = e.clientX;
		const startW = width;
		const move = (ev: PointerEvent) => {
			width = Math.max(300, Math.min(900, startW + (startX - ev.clientX)));
		};
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			localStorage.setItem('gdd-dock-width', String(width));
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	}
</script>

{#if editorUi.rightPanel}
	<aside class="dock" style:width="{width}px" aria-label="Side panel">
		<div
			class="resizer"
			role="separator"
			aria-orientation="vertical"
			aria-label="Resize panel"
			onpointerdown={startResize}
		></div>
		<div class="tabs" role="tablist">
			{#each tabs as tab (tab.id)}
				<button
					type="button"
					role="tab"
					class:active={editorUi.rightPanel === tab.id}
					aria-selected={editorUi.rightPanel === tab.id}
					title="{tab.label} ({tab.shortcut})"
					onclick={() => (editorUi.rightPanel = tab.id)}
				>
					{tab.label}
				</button>
			{/each}
			<button
				type="button"
				class="close btn ghost icon"
				aria-label="Close panel"
				onclick={() => editorUi.close()}
			>
				<X size={16} />
			</button>
		</div>
		<div class="content">
			{#if editorUi.rightPanel === 'brief'}
				<BriefPanel />
			{:else if editorUi.rightPanel === 'outline'}
				<OutlinePanel />
			{:else}
				<PreviewPane />
			{/if}
		</div>
	</aside>
{/if}

<style>
	.dock {
		position: relative;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		min-height: 0;
		background: var(--surface);
		border-left: 1px solid var(--border);
	}
	.resizer {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -3px;
		width: 6px;
		cursor: col-resize;
		z-index: 5;
	}
	.resizer:hover {
		background: var(--accent-soft);
	}
	.tabs {
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 6px 6px 0 10px;
		border-bottom: 1px solid var(--border);
	}
	[role='tab'] {
		padding: 7px 10px 8px;
		border: 0;
		border-bottom: 2px solid transparent;
		background: none;
		color: var(--text-muted);
		font-weight: 600;
		cursor: pointer;
	}
	[role='tab']:hover {
		color: var(--text);
	}
	[role='tab'].active {
		border-bottom-color: var(--accent);
		color: var(--text);
	}
	.close {
		margin-left: auto;
		margin-bottom: 4px;
	}
	.content {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
</style>
