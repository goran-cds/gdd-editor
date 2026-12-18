<script lang="ts">
	import { page } from '$app/state';
	import Sidebar from '#lib/components/layout/Sidebar.svelte';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	editorUi.init();
</script>

<svelte:head>
	<title>{projectStore.project?.name ?? 'Project'} · GDD Editor</title>
</svelte:head>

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
