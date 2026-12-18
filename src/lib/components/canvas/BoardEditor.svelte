<script lang="ts">
	import { SvelteFlowProvider } from '@xyflow/svelte';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import BriefPanel from '../fields/BriefPanel.svelte';
	import Canvas from './Canvas.svelte';
	import CardRail from './CardRail.svelte';
</script>

<SvelteFlowProvider>
	<div class="editor">
		<CardRail />
		<Canvas />
		{#if editorUi.briefOpen}<BriefPanel />{/if}
	</div>
</SvelteFlowProvider>

<style>
	.editor {
		display: flex;
		flex: 1;
		min-height: 0;
	}
</style>
