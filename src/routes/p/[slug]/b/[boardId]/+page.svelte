<script lang="ts">
	import Breadcrumbs from '#lib/components/layout/Breadcrumbs.svelte';
	import SaveIndicator from '#lib/components/layout/SaveIndicator.svelte';
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';
	import { SECTION_BLURBS } from '#lib/model/sections.ts';
	import { projectStore as ps } from '#lib/stores/project.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const board = $derived(data.board);
	const section = $derived(ps.section(board.sectionId));
</script>

<header class="topbar">
	<Breadcrumbs boardId={board.id} />
	<div class="actions">
		<SaveIndicator />
		<ThemeToggle />
	</div>
</header>

<div class="board">
	<p class="muted">{section ? SECTION_BLURBS[section.kind] : ''}</p>
</div>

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
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.board {
		flex: 1;
		padding: 24px;
		background: var(--bg-canvas);
	}
</style>
