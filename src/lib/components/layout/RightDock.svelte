<script lang="ts">
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import OutlinePanel from '../export/OutlinePanel.svelte';
	import PreviewPane from '../export/PreviewPane.svelte';
	import BriefPanel from '../fields/BriefPanel.svelte';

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
	<aside class="dock" style:width="{width}px" aria-label={editorUi.rightPanel}>
		<div
			class="resizer"
			role="separator"
			aria-orientation="vertical"
			aria-label="Resize panel"
			onpointerdown={startResize}
		></div>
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
	.content {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
</style>
