<script lang="ts" module>
	export type ProjectAction = 'rename' | 'duplicate' | 'cover' | 'archive' | 'delete';
</script>

<script lang="ts">
	import { Archive, ArchiveRestore, Copy, Ellipsis, Image, Pencil, Trash2 } from '@lucide/svelte';
	import { assetUrl } from '#lib/api.ts';
	import type { ProjectSummary } from '#lib/model/types.ts';
	import { hueFrom, timeAgo } from '#lib/util/time.ts';
	import PopupMenu from '../ui/PopupMenu.svelte';
	import type { MenuItem } from '../ui/menu.ts';

	interface Props {
		project: ProjectSummary;
		onaction: (action: ProjectAction, project: ProjectSummary) => void;
	}

	let { project, onaction }: Props = $props();

	let menu = $state<{ x: number; y: number } | null>(null);
	const hue = $derived(hueFrom(project.id));

	const items: MenuItem[] = $derived([
		{ label: 'Rename', icon: Pencil, onselect: () => onaction('rename', project) },
		{ label: 'Duplicate', icon: Copy, onselect: () => onaction('duplicate', project) },
		{ label: 'Set cover image', icon: Image, onselect: () => onaction('cover', project) },
		{
			label: project.archived ? 'Unarchive' : 'Archive',
			icon: project.archived ? ArchiveRestore : Archive,
			onselect: () => onaction('archive', project)
		},
		{
			label: 'Delete…',
			icon: Trash2,
			danger: true,
			separator: true,
			onselect: () => onaction('delete', project)
		}
	]);

	function openMenu(e: MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		menu =
			e.type === 'contextmenu' ? { x: e.clientX, y: e.clientY } : { x: r.left, y: r.bottom + 4 };
	}
</script>

<article class="card" class:archived={project.archived} oncontextmenu={openMenu}>
	<a href="/p/{project.slug}" class="cover" style:--hue={hue}>
		{#if project.cover}
			<img src={assetUrl(project.slug, project.cover)} alt="" loading="lazy" />
		{:else}
			<span class="initial">{project.name.slice(0, 1).toUpperCase()}</span>
		{/if}
	</a>
	<div class="meta">
		<div class="text">
			<a href="/p/{project.slug}" class="name" title={project.name}>{project.name}</a>
			<span class="muted small">Edited {timeAgo(project.updatedAt)}</span>
		</div>
		<button
			type="button"
			class="btn ghost icon"
			aria-label="Project actions"
			aria-haspopup="menu"
			onclick={openMenu}
		>
			<Ellipsis size={18} />
		</button>
	</div>
</article>

{#if menu}
	<PopupMenu x={menu.x} y={menu.y} {items} onclose={() => (menu = null)} />
{/if}

<style>
	.card {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-sm);
		overflow: hidden;
		transition:
			box-shadow 0.15s,
			transform 0.15s;
	}
	.card:hover {
		box-shadow: var(--shadow-md);
		transform: translateY(-1px);
	}
	.card.archived {
		opacity: 0.7;
	}
	.cover {
		display: grid;
		place-items: center;
		aspect-ratio: 16 / 9;
		background: linear-gradient(
			135deg,
			hsl(var(--hue) 70% 62%),
			hsl(calc(var(--hue) + 40) 65% 48%)
		);
		text-decoration: none;
	}
	.cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.initial {
		font-size: 44px;
		font-weight: 700;
		color: rgb(255 255 255 / 0.9);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 8px 10px 14px;
	}
	.text {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1;
	}
	.name {
		font-weight: 600;
		color: var(--text);
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.small {
		font-size: 12px;
	}
</style>
