<script lang="ts">
	import {
		Background,
		BackgroundVariant,
		Controls,
		MarkerType,
		MiniMap,
		ConnectionMode,
		SelectionMode,
		SvelteFlow,
		useSvelteFlow,
		type Edge as FlowEdge,
		type Node,
		type Viewport
	} from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import {
		ArrowDownToLine,
		ArrowUpToLine,
		ClipboardPaste,
		Copy,
		CopyPlus,
		ArrowLeftRight,
		FolderOpen,
		LogOut,
		Maximize,
		Pencil,
		Tag,
		Scissors,
		SquareDashedMousePointer,
		Trash2
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import { layoutColumns } from '#lib/model/columns.ts';
	import { CARD_COLORS, CARD_TYPES } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { dialogs } from '#lib/stores/dialogs.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { theme } from '#lib/stores/theme.svelte.ts';
	import PopupMenu from '../ui/PopupMenu.svelte';
	import type { MenuItem } from '../ui/menu.ts';
	import { addFiles, createCardAt, createCardCentered } from './actions.ts';
	import CardNode from './CardNode.svelte';
	import { CARD_COLOR_VALUES, CARD_META } from './cardMeta.ts';

	const nodeTypes = Object.fromEntries(CARD_TYPES.map((t) => [t, CardNode]));
	const flow = useSvelteFlow();

	let nodes = $state.raw<Node[]>([]);
	let edges = $state.raw<FlowEdge[]>([]);
	let wrapper: HTMLDivElement | undefined = $state();

	const savedViewport = boardStore.loadViewport();
	const initialViewport: Viewport = savedViewport ?? { x: 80, y: 60, zoom: 1 };

	/** First visit to a board: fit its cards once the side panel has taken its space. */
	function fitOnFirstVisit() {
		if (savedViewport || !boardStore.doc.cards.length) return;
		requestAnimationFrame(() =>
			requestAnimationFrame(() => void flow.fitView({ padding: '48px', maxZoom: 1 }))
		);
	}

	/* --------------------------------------------- store → Svelte Flow sync ---- */

	// Rebuild nodes only when card geometry changes (not on text edits). Unchanged nodes keep
	// their object identity so Svelte Flow doesn't re-measure them. Cards stacked in a column get
	// their position and width from the column layout.
	$effect(() => {
		const cards = boardStore.doc.cards;
		const geo = cards.map((c) => ({
			id: c.id,
			type: c.type,
			x: c.x,
			y: c.y,
			w: c.w,
			h: c.h,
			z: c.z,
			columnId: c.columnId ?? null,
			columnIndex: c.columnIndex ?? 0
		}));
		untrack(() => {
			const layout = layoutColumns(cards);
			const zOf = new Map(geo.map((g) => [g.id, g.z]));
			const prev = new Map(nodes.map((n) => [n.id, n]));
			const select = boardStore.pendingSelection;
			boardStore.pendingSelection = null;
			nodes = geo.map((g) => {
				const r = layout.get(g.id);
				const inColumn = !!(g.columnId && r);
				const x = r?.x ?? g.x;
				const y = r?.y ?? g.y;
				const w = r?.w ?? g.w;
				const h =
					g.type === 'column' ? (r?.h ?? g.h) : CARD_META[g.type].resize === 'both' ? g.h : 0;
				const z = inColumn ? Math.max(g.z, (zOf.get(g.columnId!) ?? 0) + 1) : g.z;
				const p = prev.get(g.id);
				const selected = select ? select.includes(g.id) : (p?.selected ?? false);
				if (
					p &&
					p.position.x === x &&
					p.position.y === y &&
					p.width === w &&
					(p.height ?? 0) === h &&
					p.zIndex === z &&
					p.selected === selected
				)
					return p;
				return {
					id: g.id,
					type: g.type,
					position: { x, y },
					width: w,
					height: h || undefined,
					zIndex: z,
					data: {},
					selected,
					measured: p?.measured,
					class: inColumn ? 'in-column' : undefined
				};
			});
		});
	});

	$effect(() => {
		const list = boardStore.doc.edges.map((e) => ({ ...e }));
		untrack(() => {
			const prevSel = new Set(edges.filter((e) => e.selected).map((e) => e.id));
			edges = list.map((e) => ({
				id: e.id,
				source: e.source,
				target: e.target,
				sourceHandle: e.sourceHandle ?? undefined,
				targetHandle: e.targetHandle ?? undefined,
				label: e.label || undefined,
				markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
				interactionWidth: 18,
				selected: prevSel.has(e.id)
			}));
		});
	});

	const selectedIds = $derived(nodes.filter((n) => n.selected).map((n) => n.id));

	function select(ids: string[]) {
		const set = new Set(ids);
		nodes = nodes.map((n) =>
			n.selected === set.has(n.id) ? n : { ...n, selected: set.has(n.id) }
		);
	}

	/* ---------------------------------------------------------- pointer ---- */

	let pointer = { x: 0, y: 0 };
	let pointerInside = false;

	function flowPoint(clientX: number, clientY: number) {
		return flow.screenToFlowPosition({ x: clientX, y: clientY });
	}

	function viewportCenter() {
		const r = wrapper?.getBoundingClientRect();
		if (!r) return { x: 0, y: 0 };
		return flowPoint(r.left + r.width / 2, r.top + r.height / 2);
	}

	/** Where keyboard-created / pasted cards go: the pointer if it's over the canvas, else centre. */
	function insertionPoint() {
		return pointerInside ? flowPoint(pointer.x, pointer.y) : viewportCenter();
	}

	function onPaneDoubleClick(e: MouseEvent) {
		const target = e.target as HTMLElement;
		if (!target.classList.contains('svelte-flow__pane')) return;
		const p = flowPoint(e.clientX, e.clientY);
		void createCardAt('note', p.x - 12, p.y - 16);
	}

	/* ------------------------------------------------------------- menus ---- */

	let menu = $state<{ x: number; y: number; items: MenuItem[]; colors?: string[] } | null>(null);

	function paneMenu(event: MouseEvent) {
		event.preventDefault();
		const p = flowPoint(event.clientX, event.clientY);
		const add: MenuItem[] = CARD_TYPES.map((t, i) => ({
			label: `Add ${CARD_META[t].label.toLowerCase()}`,
			icon: CARD_META[t].icon,
			separator: i === 0 ? false : undefined,
			onselect: () => void createCardAt(t, p.x, p.y)
		}));
		menu = {
			x: event.clientX,
			y: event.clientY,
			items: [
				...add,
				{
					label: 'Paste',
					icon: ClipboardPaste,
					shortcut: 'Ctrl+V',
					separator: true,
					disabled: !boardStore.hasClipboard,
					onselect: () => boardStore.paste(p)
				},
				{
					label: 'Select all',
					icon: SquareDashedMousePointer,
					shortcut: 'Ctrl+A',
					onselect: () => select(nodes.map((n) => n.id))
				},
				{
					label: 'Fit to screen',
					icon: Maximize,
					shortcut: 'Shift+1',
					onselect: () => void flow.fitView({ padding: '48px', duration: 200 })
				}
			]
		};
	}

	function cardMenu(event: MouseEvent, id: string) {
		event.preventDefault();
		const ids = selectedIds.includes(id) ? selectedIds : [id];
		if (!selectedIds.includes(id)) select([id]);
		const single = ids.length === 1 ? boardStore.card(ids[0]) : undefined;
		const items: MenuItem[] = [];
		if (single?.type === 'board') {
			items.push(
				{
					label: 'Open board',
					icon: FolderOpen,
					shortcut: 'Dbl-click',
					onselect: () => openBoard(single.id)
				},
				{ label: 'Rename board…', icon: Pencil, onselect: () => void renameBoard(single.id) }
			);
		} else if (single && CARD_META[single.type].editable)
			items.push({
				label: 'Edit',
				icon: Pencil,
				shortcut: 'Enter',
				onselect: () => (boardStore.editingId = single.id)
			});
		if (single?.columnId)
			items.push({
				label: 'Take out of column',
				icon: LogOut,
				onselect: () => takeOutOfColumn(single.id)
			});
		items.push(
			{
				label: 'Duplicate',
				icon: CopyPlus,
				shortcut: 'Ctrl+D',
				separator: items.length > 0,
				onselect: () => boardStore.duplicate(ids)
			},
			{ label: 'Copy', icon: Copy, shortcut: 'Ctrl+C', onselect: () => boardStore.copy(ids) },
			{ label: 'Cut', icon: Scissors, shortcut: 'Ctrl+X', onselect: () => void cut(ids) },
			{
				label: 'Bring to front',
				icon: ArrowUpToLine,
				separator: true,
				onselect: () => boardStore.bringToFront(ids)
			},
			{ label: 'Send to back', icon: ArrowDownToLine, onselect: () => boardStore.sendToBack(ids) },
			{
				label: ids.length > 1 ? `Delete ${ids.length} cards` : 'Delete',
				icon: Trash2,
				shortcut: 'Del',
				danger: true,
				separator: true,
				onselect: () => void deleteCards(ids)
			}
		);
		menu = { x: event.clientX, y: event.clientY, items, colors: ids };
	}

	function edgeMenu(event: MouseEvent, edgeId: string) {
		event.preventDefault();
		const edge = boardStore.doc.edges.find((e) => e.id === edgeId);
		if (!edge) return;
		menu = {
			x: event.clientX,
			y: event.clientY,
			items: [
				{
					label: edge.label ? 'Edit label…' : 'Add label…',
					icon: Tag,
					onselect: () => void labelEdge(edgeId)
				},
				{
					label: 'Reverse direction',
					icon: ArrowLeftRight,
					onselect: () =>
						boardStore.updateEdge(edgeId, {
							source: edge.target,
							target: edge.source,
							sourceHandle: edge.targetHandle,
							targetHandle: edge.sourceHandle
						})
				},
				{
					label: 'Delete arrow',
					icon: Trash2,
					danger: true,
					separator: true,
					onselect: () => boardStore.removeCards([], [edgeId])
				}
			]
		};
	}

	async function labelEdge(edgeId: string) {
		const edge = boardStore.doc.edges.find((e) => e.id === edgeId);
		const label = await dialogs.prompt('Arrow label', {
			value: edge?.label ?? '',
			placeholder: 'e.g. unlocks, leads to, on death'
		});
		if (label !== null) boardStore.updateEdge(edgeId, { label: label.trim() });
	}

	function openBoard(cardId: string) {
		const c = boardStore.card(cardId);
		if (c?.type === 'board') void goto(`/p/${boardStore.slug}/b/${c.data.boardId}`);
	}

	async function renameBoard(cardId: string) {
		const c = boardStore.card(cardId);
		if (c?.type !== 'board') return;
		const title = await dialogs.prompt('Rename board', { value: c.data.title });
		if (title?.trim())
			await boardStore.renameSubBoard(cardId, title).catch((e: unknown) => toasts.error(e));
	}

	function takeOutOfColumn(cardId: string) {
		const n = nodes.find((x) => x.id === cardId);
		const c = boardStore.card(cardId);
		if (!n || !c?.columnId) return;
		const col = boardStore.card(c.columnId);
		// Drop it just to the right of its column.
		const x = (col ? col.x + col.w : n.position.x) + 24;
		boardStore.dropCards([{ id: cardId, x, y: n.position.y, w: c.w, h: c.h }]);
	}

	/** Sub-boards behind board cards among `ids`, including cards stacked in deleted columns. */
	function boardIdsIn(ids: string[]) {
		const set = new Set(ids);
		return boardStore.doc.cards
			.filter((c) => c.type === 'board' && set.has(c.id))
			.map((c) => (c.type === 'board' ? c.data.boardId : ''));
	}

	/** Ask before deleting cards that would also delete sub-boards (that can't be undone). */
	async function confirmDeletion(ids: string[]): Promise<boolean> {
		const boards = boardIdsIn(ids);
		if (!boards.length) return true;
		const names = boards.map((id) => `“${projectStore.board(id)?.title ?? 'Board'}”`).join(', ');
		return dialogs.confirm(
			boards.length > 1 ? 'Delete boards' : 'Delete board',
			`This also deletes ${names} and everything on ${boards.length > 1 ? 'them' : 'it'}, including boards inside. This can't be undone.`,
			{ confirmLabel: 'Delete', danger: true }
		);
	}

	async function deleteCards(ids: string[], confirmed = false) {
		if (!confirmed && !(await confirmDeletion(ids))) return;
		const boards = boardIdsIn(ids);
		boardStore.removeCards(ids);
		if (boards.length)
			await boardStore.deleteSubBoards(boards).catch((e: unknown) => toasts.error(e));
	}

	async function cut(ids: string[]) {
		if (!ids.length || !(await confirmDeletion(ids))) return;
		boardStore.copy(ids);
		await deleteCards(ids, true);
	}

	/* -------------------------------------------------------------- drag ---- */

	// While a column is dragged, move its stacked cards with it; highlight columns under a dragged card.
	function onNodeDrag(dragged: Node[]) {
		const columnMoves = new Map<string, { dx: number; dy: number }>();
		let hover: string | null = null;
		for (const n of dragged) {
			const c = boardStore.card(n.id);
			if (!c) continue;
			if (c.type === 'column')
				columnMoves.set(c.id, { dx: n.position.x - c.x, dy: n.position.y - c.y });
			else if (dragged.length === 1 || !dragged.some((d) => d.id === c.columnId)) {
				const w = n.measured?.width ?? c.w;
				const h = n.measured?.height ?? c.h;
				hover = boardStore.columnAt(n.position.x + w / 2, n.position.y + Math.min(h, 60) / 2, c.id);
			}
		}
		boardStore.dropColumnId = hover;
		if (!columnMoves.size) return;
		const draggedIds = new Set(dragged.map((d) => d.id));
		const layout = layoutColumns(boardStore.doc.cards);
		nodes = nodes.map((n) => {
			const c = boardStore.card(n.id);
			const move = c?.columnId ? columnMoves.get(c.columnId) : undefined;
			const r = layout.get(n.id);
			if (!move || !r || draggedIds.has(n.id)) return n;
			return { ...n, position: { x: r.x + move.dx, y: r.y + move.dy } };
		});
	}

	/* ---------------------------------------------------------- keyboard ---- */

	function isTyping(target: EventTarget | null) {
		const el = target as HTMLElement | null;
		return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
	}

	function onKeydown(e: KeyboardEvent) {
		if (isTyping(e.target) || document.querySelector('dialog[open]')) return;
		const mod = e.ctrlKey || e.metaKey;
		const key = e.key.toLowerCase();

		if (mod && key === 'z' && !e.shiftKey) boardStore.undo();
		else if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) boardStore.redo();
		else if (mod && key === 'd') boardStore.duplicate(selectedIds);
		else if (mod && key === 'c') boardStore.copy(selectedIds);
		else if (mod && key === 'x') void cut(selectedIds);
		else if (mod && key === 'v') {
			// Only handle in-app cards here; image paste is handled by the paste event.
			if (!boardStore.hasClipboard) return;
			boardStore.paste(insertionPoint());
		} else if (mod && key === 'a') select(nodes.map((n) => n.id));
		else if (!mod && e.key === 'Enter' && selectedIds.length === 1) {
			const c = boardStore.card(selectedIds[0]);
			if (c && CARD_META[c.type].editable) boardStore.editingId = c.id;
		} else if (e.key === 'Escape') {
			boardStore.editingId = null;
			select([]);
		} else if (!mod && !e.altKey && key === 'n') {
			const p = insertionPoint();
			void createCardCentered('note', p.x, p.y);
		} else if (!mod && !e.altKey && key === 'h') {
			const p = insertionPoint();
			void createCardCentered('heading', p.x, p.y);
		} else if (mod && e.key === '\\') {
			editorUi.toggle('brief');
		} else if (mod && e.shiftKey && key === 'o') {
			editorUi.toggle('outline');
		} else if (mod && e.shiftKey && key === 'p') {
			editorUi.toggle('preview');
		} else if (mod && key === 'e') {
			editorUi.exportOpen = true;
		} else if (e.key === '?') {
			editorUi.shortcutsOpen = true;
		} else if (e.shiftKey && e.code === 'Digit1') {
			void flow.fitView({ padding: '48px', duration: 200 });
		} else return;
		e.preventDefault();
	}

	/* ----------------------------------------------------- files & paste ---- */

	function onDrop(e: DragEvent) {
		const files = [...(e.dataTransfer?.files ?? [])];
		if (!files.length) return;
		e.preventDefault();
		void addFiles(files, flowPoint(e.clientX, e.clientY));
	}

	function onPaste(e: ClipboardEvent) {
		if (isTyping(e.target)) return;
		const files = [...(e.clipboardData?.files ?? [])].filter((f) =>
			/^(image|audio)\//.test(f.type)
		);
		if (!files.length) return;
		e.preventDefault();
		void addFiles(files, insertionPoint());
	}

	// Select and centre a card requested by the outline panel or search.
	$effect(() => {
		const id = editorUi.focusCardId;
		if (!id) return;
		const n = nodes.find((x) => x.id === id);
		if (!n) return;
		editorUi.focusCardId = null;
		select([id]);
		const w = n.measured?.width ?? n.width ?? 200;
		const h = n.measured?.height ?? n.height ?? 100;
		void flow.setCenter(n.position.x + w / 2, n.position.y + h / 2, {
			zoom: Math.max(flow.getZoom(), 0.8),
			duration: 300
		});
	});

	// Leaving a card's edit mode ends its undo "burst".
	$effect(() => {
		if (boardStore.editingId === null) boardStore.breakCoalescing();
	});
</script>

<svelte:window onkeydown={onKeydown} onpaste={onPaste} />

<div
	class="canvas"
	bind:this={wrapper}
	ondblclick={onPaneDoubleClick}
	onpointermove={(e) => {
		pointer = { x: e.clientX, y: e.clientY };
		pointerInside = true;
	}}
	onpointerleave={() => (pointerInside = false)}
	ondragover={(e) => e.dataTransfer?.types.includes('Files') && e.preventDefault()}
	ondrop={onDrop}
	role="application"
	aria-label="Board canvas"
>
	<SvelteFlow
		bind:nodes
		bind:edges
		{nodeTypes}
		{initialViewport}
		oninit={fitOnFirstVisit}
		forceColorMode={theme.resolved}
		minZoom={0.1}
		maxZoom={2.5}
		zoomOnDoubleClick={false}
		selectionOnDrag
		selectionMode={SelectionMode.Partial}
		panOnDrag={[1]}
		panActivationKey="Space"
		deleteKey={['Delete', 'Backspace']}
		multiSelectionKey={['Shift', 'Control', 'Meta']}
		connectionMode={ConnectionMode.Loose}
		connectionRadius={28}
		onbeforeconnect={(c) => {
			boardStore.addEdge(c.source, c.target, c.sourceHandle, c.targetHandle);
			return false;
		}}
		onbeforedelete={async ({ nodes: gone }) => confirmDeletion(gone.map((n) => n.id))}
		onlyRenderVisibleElements
		proOptions={{ hideAttribution: true }}
		onnodedrag={({ nodes: dragged }) => onNodeDrag(dragged)}
		onnodedragstop={({ nodes: dragged }) =>
			boardStore.dropCards(
				dragged.map((n) => {
					const c = boardStore.card(n.id);
					return {
						id: n.id,
						...n.position,
						w: n.measured?.width ?? c?.w ?? 0,
						h: n.measured?.height ?? c?.h ?? 0
					};
				})
			)}
		ondelete={({ nodes: gone, edges: goneEdges }) => {
			const ids = gone.map((n) => n.id);
			const boards = boardIdsIn(ids);
			boardStore.removeCards(
				ids,
				goneEdges.map((e) => e.id)
			);
			if (boards.length)
				void boardStore.deleteSubBoards(boards).catch((e: unknown) => toasts.error(e));
		}}
		onmoveend={(_, vp) => boardStore.saveViewport(vp)}
		onpanecontextmenu={({ event }) => paneMenu(event)}
		onnodecontextmenu={({ event, node }) => cardMenu(event, node.id)}
		onselectioncontextmenu={({ event, nodes: sel }) => sel[0] && cardMenu(event, sel[0].id)}
		onedgecontextmenu={({ event, edge }) => edgeMenu(event, edge.id)}
		onpaneclick={() => (boardStore.editingId = null)}
	>
		<Background variant={BackgroundVariant.Dots} gap={24} size={1.6} />
		<Controls showLock={false} />
		{#if boardStore.doc.cards.length}<MiniMap pannable zoomable />{/if}
	</SvelteFlow>
	{#if boardStore.doc.cards.length === 0}
		<div class="empty-hint" aria-hidden="true">
			<p><strong>This board is empty.</strong></p>
			<p>
				Double-click anywhere to write a note, drag a card from the left,<br />or drop images and
				audio here.
			</p>
			<p class="small">Press <kbd>?</kbd> for shortcuts</p>
		</div>
	{/if}
</div>

{#if menu}
	<PopupMenu x={menu.x} y={menu.y} items={menu.items} onclose={() => (menu = null)}>
		{#snippet header(close: () => void)}
			{#if menu?.colors}
				{@const ids = menu.colors}
				<div class="colors" role="group" aria-label="Colour">
					{#each CARD_COLORS as color (color)}
						<button
							type="button"
							class="dot"
							class:none={color === 'none'}
							style:--c={CARD_COLOR_VALUES[color] ?? 'transparent'}
							title={color === 'none' ? 'No colour' : color}
							aria-label={color === 'none' ? 'No colour' : color}
							onclick={() => {
								boardStore.setColor(ids, color);
								close();
							}}
						></button>
					{/each}
				</div>
			{/if}
		{/snippet}
	</PopupMenu>
{/if}

<style>
	.canvas {
		position: relative;
		flex: 1;
		min-width: 0;
		height: 100%;
	}
	.canvas :global(.svelte-flow) {
		--xy-background-color: var(--bg-canvas);
		--xy-background-pattern-dots-color-default: var(--bg-canvas-dot);
		--xy-node-border-radius: 6px;
		--xy-selection-background-color: color-mix(in srgb, var(--accent) 10%, transparent);
		--xy-selection-border: 1px dashed var(--accent);
		--xy-edge-stroke-default: var(--text-muted);
		--xy-edge-stroke-selected-default: var(--accent);
		--xy-edge-stroke-width-default: 1.6;
		--xy-minimap-background-color-default: var(--surface);
		--xy-minimap-mask-background-color-default: color-mix(
			in srgb,
			var(--bg-canvas) 70%,
			transparent
		);
		--xy-minimap-node-background-color-default: var(--border-strong);
		--xy-controls-button-background-color-default: var(--surface);
		--xy-controls-button-background-color-hover-default: var(--surface-hover);
		--xy-controls-button-color-default: var(--text);
		--xy-controls-button-border-color-default: var(--border);
		--xy-resize-background-color-default: var(--accent);
		--xy-edge-label-background-color-default: var(--surface);
		--xy-edge-label-color-default: var(--text);
		background: var(--bg-canvas);
	}
	/* Our cards draw their own chrome; remove the default node box. */
	.canvas :global(.svelte-flow__node) {
		padding: 0;
		border: 0;
		background: transparent;
		box-shadow: none;
		border-radius: 0;
		width: auto;
		text-align: left;
		cursor: default;
	}
	.canvas :global(.svelte-flow__node.selectable:hover),
	.canvas :global(.svelte-flow__node.selected) {
		box-shadow: none;
	}
	.canvas :global(.svelte-flow__minimap) {
		border: 1px solid var(--border);
		border-radius: var(--radius);
		overflow: hidden;
	}
	.canvas :global(.svelte-flow__controls) {
		box-shadow: var(--shadow-md);
		border-radius: var(--radius);
		overflow: hidden;
	}
	.empty-hint {
		position: absolute;
		top: 42%;
		left: 50%;
		transform: translate(-50%, -50%);
		color: var(--text-faint);
		text-align: center;
		pointer-events: none;
		user-select: none;
	}
	.empty-hint p {
		margin: 0 0 6px;
	}
	.empty-hint strong {
		color: var(--text-muted);
		font-size: 15px;
	}
	.empty-hint .small {
		margin-top: 12px;
		font-size: 12px;
	}
	.empty-hint kbd {
		padding: 0 5px;
		border: 1px solid var(--border-strong);
		border-radius: 3px;
		font-family: inherit;
	}
	.colors {
		display: flex;
		gap: 6px;
		padding: 6px 8px 8px;
		border-bottom: 1px solid var(--border);
		margin-bottom: 4px;
	}
	.dot {
		width: 18px;
		height: 18px;
		padding: 0;
		border: 1px solid var(--border-strong);
		border-radius: 50%;
		background: var(--c);
		cursor: pointer;
	}
	.dot.none {
		background:
			linear-gradient(
				135deg,
				transparent 45%,
				var(--danger) 45%,
				var(--danger) 55%,
				transparent 55%
			),
			var(--surface);
	}
	.dot:hover {
		transform: scale(1.15);
	}
</style>
