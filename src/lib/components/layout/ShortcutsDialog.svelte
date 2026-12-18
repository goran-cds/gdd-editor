<script lang="ts">
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import Modal from '../ui/Modal.svelte';

	const groups: { title: string; keys: [string, string][] }[] = [
		{
			title: 'Cards',
			keys: [
				['Double-click canvas', 'New note'],
				['N / H', 'New note / heading at the pointer'],
				['Enter / Double-click', 'Edit selected card'],
				['Esc', 'Stop editing, clear selection'],
				['Ctrl+D', 'Duplicate'],
				['Ctrl+C / X / V', 'Copy / cut / paste'],
				['Delete', 'Delete selection'],
				['Ctrl+A', 'Select all'],
				['Drag a side dot', 'Draw an arrow to another card']
			]
		},
		{
			title: 'Canvas',
			keys: [
				['Wheel', 'Zoom'],
				['Space+drag / middle drag', 'Pan'],
				['Drag on empty space', 'Select an area'],
				['Shift+1', 'Fit everything on screen'],
				['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo']
			]
		},
		{
			title: 'Panels',
			keys: [
				['Ctrl+K', 'Search the whole project'],
				['Ctrl+\\', 'Brief'],
				['Ctrl+Shift+O', 'Outline (export order)'],
				['Ctrl+Shift+P', 'Markdown preview'],
				['Ctrl+E', 'Export'],
				['?', 'This list']
			]
		}
	];
</script>

<Modal bind:open={editorUi.shortcutsOpen} title="Keyboard shortcuts" width="620px">
	<div class="groups">
		{#each groups as g (g.title)}
			<section>
				<h3>{g.title}</h3>
				<dl>
					{#each g.keys as [k, v] (k)}
						<dt><kbd>{k}</kbd></dt>
						<dd>{v}</dd>
					{/each}
				</dl>
			</section>
		{/each}
	</div>
</Modal>

<style>
	.groups {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px 24px;
	}
	section:first-child {
		grid-row: span 2;
	}
	h3 {
		margin: 4px 0 8px;
		font-size: 12px;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 6px 12px;
		margin: 0 0 12px;
		font-size: 13px;
	}
	dd {
		margin: 0;
	}
	kbd {
		display: inline-block;
		padding: 1px 6px;
		border: 1px solid var(--border);
		border-bottom-width: 2px;
		border-radius: 4px;
		background: var(--surface-2);
		font-family: inherit;
		font-size: 11.5px;
		white-space: nowrap;
	}
</style>
