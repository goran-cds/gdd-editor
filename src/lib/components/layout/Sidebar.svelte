<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		ArrowDown,
		ArrowLeft,
		ArrowUp,
		ChevronRight,
		Ellipsis,
		Eye,
		EyeOff,
		LayoutGrid,
		Pencil,
		Plus,
		Search,
		Trash2
	} from '@lucide/svelte';
	import type { BoardSummary } from '#lib/api.ts';
	import { SECTION_BLURBS } from '#lib/model/sections.ts';
	import type { Section } from '#lib/model/types.ts';
	import { dialogs } from '#lib/stores/dialogs.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore as ps } from '#lib/stores/project.svelte.ts';
	import PopupMenu from '../ui/PopupMenu.svelte';
	import type { MenuItem } from '../ui/menu.ts';
	import SectionIcon from './SectionIcon.svelte';

	let { activeBoardId }: { activeBoardId: string | null } = $props();

	const activePath = $derived(activeBoardId ? ps.boardPath(activeBoardId).map((b) => b.id) : []);
	const activeSectionId = $derived(activeBoardId ? ps.board(activeBoardId)?.sectionId : null);

	let showHidden = $state(false);
	let editingId = $state<string | null>(null);
	let editValue = $state('');
	let editingProject = $state(false);
	let menu = $state<{ x: number; y: number; items: MenuItem[] } | null>(null);

	/* ----------------------------------------------------------- renaming ---- */

	function startRename(s: Section) {
		editingId = s.id;
		editValue = s.title;
	}
	function commitRename() {
		const id = editingId;
		editingId = null;
		if (!id) return;
		const title = editValue.trim();
		if (title && title !== ps.section(id)?.title) void ps.updateSection(id, { title });
	}
	function renameKeys(e: KeyboardEvent) {
		if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
		if (e.key === 'Escape') {
			editingId = null;
			editingProject = false;
		}
	}
	function focusSelect(node: HTMLInputElement) {
		node.focus();
		node.select();
	}

	/* ------------------------------------------------------------- menus ---- */

	function sectionMenu(e: MouseEvent, s: Section) {
		e.preventDefault();
		e.stopPropagation();
		const list = ps.project?.sections ?? [];
		const index = list.findIndex((x) => x.id === s.id);
		const items: MenuItem[] = [
			{ label: 'Rename', icon: Pencil, onselect: () => startRename(s) },
			{
				label: 'Move up',
				icon: ArrowUp,
				disabled: index === 0,
				onselect: () => void ps.moveSection(s.id, index - 1)
			},
			{
				label: 'Move down',
				icon: ArrowDown,
				disabled: index === list.length - 1,
				onselect: () => void ps.moveSection(s.id, index + 1)
			},
			s.hidden
				? {
						label: 'Show section',
						icon: Eye,
						onselect: () => void ps.updateSection(s.id, { hidden: false })
					}
				: {
						label: 'Hide section',
						icon: EyeOff,
						onselect: () => void ps.updateSection(s.id, { hidden: true })
					}
		];
		if (s.kind === 'custom')
			items.push({
				label: 'Delete section…',
				icon: Trash2,
				danger: true,
				separator: true,
				onselect: () => void deleteSection(s)
			});
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		menu =
			e.type === 'contextmenu'
				? { x: e.clientX, y: e.clientY, items }
				: { x: r.right - 4, y: r.bottom + 2, items };
	}

	async function deleteSection(s: Section) {
		const ok = await dialogs.confirm(
			'Delete section',
			`Delete “${s.title}” and everything on its boards? This can't be undone.`,
			{ confirmLabel: 'Delete', danger: true }
		);
		if (!ok) return;
		const wasActive = activeSectionId === s.id;
		await ps.deleteSection(s.id);
		if (wasActive && ps.visibleSections[0])
			await goto(`/p/${ps.slug}/b/${ps.visibleSections[0].id}`);
	}

	async function addSection() {
		const s = await ps.addSection();
		if (s) {
			await goto(`/p/${ps.slug}/b/${s.id}`);
			startRename(s);
		}
	}

	/* ------------------------------------------------------- drag reorder ---- */
	// Pointer-based (not HTML5 DnD) so it behaves the same everywhere and can be tested.

	let listEl: HTMLUListElement | undefined = $state();
	let dragId = $state<string | null>(null);
	let dropIndex = $state<number | null>(null);
	let suppressClick = false;

	function onRowPointerDown(e: PointerEvent, s: Section) {
		if (e.button !== 0 || s.hidden || editingId === s.id) return;
		if ((e.target as HTMLElement).closest('button')) return;
		const startY = e.clientY;
		let active = false;

		const move = (ev: PointerEvent) => {
			if (!active && Math.abs(ev.clientY - startY) < 5) return;
			if (!active) {
				active = true;
				dragId = s.id;
			}
			const rows = [...(listEl?.querySelectorAll<HTMLElement>('li[data-index]') ?? [])];
			let index = rows.length;
			for (const row of rows) {
				const r = row.getBoundingClientRect();
				if (ev.clientY < r.top + r.height / 2) {
					index = Number(row.dataset.index);
					break;
				}
			}
			dropIndex = index;
		};
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			if (active) {
				suppressClick = true;
				setTimeout(() => (suppressClick = false), 0);
				applyDrop();
			}
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	}

	function applyDrop() {
		if (dragId && dropIndex !== null) {
			const list = ps.project?.sections ?? [];
			const from = list.findIndex((s) => s.id === dragId);
			// dropIndex indexes the visible list; convert to a full-list index.
			const anchor = ps.visibleSections[dropIndex];
			let to = anchor ? list.findIndex((s) => s.id === anchor.id) : list.length;
			if (from < to) to--;
			if (from !== to) void ps.moveSection(dragId, to);
		}
		dragId = null;
		dropIndex = null;
	}
</script>

{#snippet boardTree(parentId: string, depth: number)}
	{#each ps.childBoards(parentId) as child (child.id)}
		{@render boardLink(child, depth)}
		{#if activePath.includes(child.id)}
			{@render boardTree(child.id, depth + 1)}
		{/if}
	{/each}
{/snippet}

{#snippet boardLink(b: BoardSummary, depth: number)}
	<a
		class="sub"
		class:active={b.id === activeBoardId}
		href="/p/{ps.slug}/b/{b.id}"
		style:padding-left="{28 + depth * 14}px"
	>
		<LayoutGrid size={13} />
		<span class="label">{b.title}</span>
	</a>
{/snippet}

{#snippet sectionRow(s: Section, index: number)}
	<li
		class:drop-before={dropIndex === index && dragId !== s.id}
		data-index={s.hidden ? undefined : index}
	>
		{#if editingId === s.id}
			<div class="row editing">
				<SectionIcon name={s.icon} />
				<input
					class="rename"
					bind:value={editValue}
					onblur={commitRename}
					onkeydown={renameKeys}
					use:focusSelect
					maxlength="80"
				/>
			</div>
		{:else}
			<a
				class="row"
				class:active={activeSectionId === s.id}
				class:current={activeBoardId === s.id}
				class:dragging={dragId === s.id}
				href="/p/{ps.slug}/b/{s.id}"
				title={SECTION_BLURBS[s.kind]}
				draggable="false"
				onpointerdown={(e) => onRowPointerDown(e, s)}
				onclick={(e) => suppressClick && e.preventDefault()}
				oncontextmenu={(e) => sectionMenu(e, s)}
				ondblclick={(e) => {
					e.preventDefault();
					startRename(s);
				}}
			>
				<SectionIcon name={s.icon} />
				<span class="label">{s.title}</span>
				<button
					type="button"
					class="more"
					aria-label="Section actions"
					onclick={(e) => {
						e.preventDefault();
						sectionMenu(e, s);
					}}
				>
					<Ellipsis size={15} />
				</button>
			</a>
		{/if}
		{#if activeSectionId === s.id}
			{@render boardTree(s.id, 0)}
		{/if}
	</li>
{/snippet}

<aside class="sidebar">
	<a href="/" class="back"><ArrowLeft size={15} /> All games</a>

	<div class="project-name">
		{#if editingProject}
			<input
				class="rename big"
				bind:value={editValue}
				onblur={() => {
					editingProject = false;
					ps.rename(editValue);
				}}
				onkeydown={renameKeys}
				use:focusSelect
				maxlength="120"
			/>
		{:else}
			<button
				type="button"
				title="Rename project"
				onclick={() => {
					editValue = ps.project?.name ?? '';
					editingProject = true;
				}}
			>
				{ps.project?.name}
			</button>
		{/if}
	</div>

	<button type="button" class="search" onclick={() => (editorUi.searchOpen = true)}>
		<Search size={15} />
		<span>Search</span>
		<kbd>Ctrl K</kbd>
	</button>

	<nav aria-label="Sections">
		<div class="group-label">Sections</div>
		<ul bind:this={listEl}>
			{#each ps.visibleSections as s, i (s.id)}
				{@render sectionRow(s, i)}
			{/each}
			<li class="tail" class:drop-before={dropIndex === ps.visibleSections.length}>
				<button type="button" class="add" onclick={addSection}>
					<Plus size={15} /> Add section
				</button>
			</li>
		</ul>

		{#if ps.hiddenSections.length}
			<button type="button" class="group-label toggle" onclick={() => (showHidden = !showHidden)}>
				<span class="chev" class:open={showHidden}><ChevronRight size={13} /></span>
				Hidden ({ps.hiddenSections.length})
			</button>
			{#if showHidden}
				<ul class="hidden-list">
					{#each ps.hiddenSections as s, i (s.id)}
						{@render sectionRow(s, -1 - i)}
					{/each}
				</ul>
			{/if}
		{/if}
	</nav>
</aside>

{#if menu}
	<PopupMenu x={menu.x} y={menu.y} items={menu.items} onclose={() => (menu = null)} />
{/if}

<style>
	.sidebar {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow-y: auto;
		padding: 12px 10px;
		background: var(--surface);
		border-right: 1px solid var(--border);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 8px;
		color: var(--text-muted);
		font-size: 13px;
		text-decoration: none;
		border-radius: var(--radius-sm);
	}
	.back:hover {
		color: var(--text);
		background: var(--surface-hover);
	}
	.project-name {
		margin: 8px 0 14px;
	}
	.project-name button {
		width: 100%;
		padding: 4px 8px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		font-size: 16px;
		font-weight: 700;
		text-align: left;
		cursor: text;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.project-name button:hover {
		background: var(--surface-hover);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 32px;
		margin-bottom: 14px;
		padding: 0 8px 0 10px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface-2);
		color: var(--text-muted);
		cursor: pointer;
	}
	.search:hover {
		border-color: var(--border-strong);
		color: var(--text);
	}
	.search span {
		flex: 1;
		text-align: left;
	}
	.search kbd {
		font-family: inherit;
		font-size: 10.5px;
		color: var(--text-faint);
	}
	.group-label {
		padding: 0 8px 6px;
		color: var(--text-faint);
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.group-label.toggle {
		display: flex;
		align-items: center;
		gap: 4px;
		margin-top: 14px;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.chev {
		display: inline-flex;
		transition: transform 0.15s;
	}
	.chev.open {
		transform: rotate(90deg);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
	}
	li.drop-before::before {
		content: '';
		position: absolute;
		top: -1px;
		left: 6px;
		right: 6px;
		height: 2px;
		border-radius: 1px;
		background: var(--accent);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 32px;
		padding: 0 4px 0 10px;
		border-radius: var(--radius);
		color: var(--text);
		text-decoration: none;
	}
	.row:hover {
		background: var(--surface-hover);
	}
	.row.active {
		background: var(--surface-2);
		font-weight: 600;
	}
	.row.current {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.row.dragging {
		opacity: 0.4;
	}
	:global(body:has(.row.dragging)) {
		cursor: grabbing;
		user-select: none;
	}
	.row :global(svg) {
		flex-shrink: 0;
	}
	.label {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.more {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		opacity: 0;
	}
	.row:hover .more,
	.more:focus-visible {
		opacity: 1;
	}
	.more:hover {
		background: var(--border);
	}
	.rename {
		flex: 1;
		min-width: 0;
		height: 26px;
		padding: 0 6px;
		border: 1px solid var(--accent);
		border-radius: var(--radius-sm);
		background: var(--surface);
		outline: none;
	}
	.rename.big {
		width: 100%;
		font-size: 16px;
		font-weight: 700;
	}
	.editing {
		padding-right: 4px;
	}
	.sub {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 28px;
		padding-right: 8px;
		border-radius: var(--radius);
		color: var(--text-muted);
		font-size: 13px;
		text-decoration: none;
	}
	.sub:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.sub.active {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.add {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		height: 32px;
		padding: 0 10px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
	}
	.add:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.hidden-list .row {
		color: var(--text-muted);
	}
</style>
