<script lang="ts">
	import { page } from '$app/state';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import SearchPalette from '#lib/components/search/SearchPalette.svelte';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	editorUi.init();

	function onKeydown(e: KeyboardEvent) {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			editorUi.searchOpen = !editorUi.searchOpen;
		}
	}
</script>

<svelte:head>
	<title>{projectStore.project?.name ?? 'Project'} · GDD Editor</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<SearchPalette />

<div class="shell">
	<Sidebar activeBoardId={page.params.boardId ?? null} />
	<div class="main">
		{@render children()}
	</div>
</div>

<style>
	.shell {
		display: grid;
		grid-template-columns: var(--sidebar-w) minmax(0, 1fr);
		height: 100vh;
		overflow: hidden;
	}
	.main {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
</style>
