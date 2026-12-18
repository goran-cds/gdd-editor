<script lang="ts">
	import { ChevronRight } from '@lucide/svelte';
	import { projectStore as ps } from '#lib/stores/project.svelte.ts';
	import SectionIcon from './SectionIcon.svelte';

	let { boardId }: { boardId: string } = $props();

	const path = $derived(ps.boardPath(boardId));
	const section = $derived(path[0] ? ps.section(path[0].sectionId) : undefined);
</script>

<nav class="crumbs" aria-label="Breadcrumb">
	{#each path as b, i (b.id)}
		{#if i > 0}<ChevronRight size={14} class="sep" />{/if}
		{#if i === path.length - 1}
			<span class="crumb current" aria-current="page">
				{#if i === 0 && section}<SectionIcon name={section.icon} size={15} />{/if}
				{ps.boardTitle(b.id)}
			</span>
		{:else}
			<a class="crumb" href="/p/{ps.slug}/b/{b.id}">
				{#if i === 0 && section}<SectionIcon name={section.icon} size={15} />{/if}
				{ps.boardTitle(b.id)}
			</a>
		{/if}
	{/each}
</nav>

<style>
	.crumbs {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
		overflow: hidden;
	}
	.crumb {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 6px;
		border-radius: var(--radius-sm);
		color: var(--text-muted);
		text-decoration: none;
		white-space: nowrap;
	}
	a.crumb:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.crumb.current {
		color: var(--text);
		font-weight: 600;
	}
	.crumbs :global(.sep) {
		flex-shrink: 0;
		color: var(--text-faint);
	}
</style>
