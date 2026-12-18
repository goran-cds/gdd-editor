<script lang="ts">
	import { SvelteFlowProvider } from '@xyflow/svelte';
	import Canvas from './Canvas.svelte';
	import CardRail from './CardRail.svelte';
</script>

<SvelteFlowProvider>
	<div class="editor">
		<CardRail />
		<Canvas />
	</div>
</SvelteFlowProvider>

<style>
	.editor {
		display: flex;
		flex: 1;
		min-height: 0;
	}
</style>
