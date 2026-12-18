<script lang="ts">
	import {
		Background,
		BackgroundVariant,
		Controls,
		MarkerType,
		MiniMap,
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
		Maximize,
		Pencil,
		Scissors,
		SquareDashedMousePointer,
		Trash2
	} from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { CARD_COLORS, CARD_TYPES } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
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

	/* --------------------------------------------- store → Svelte Flow sync ---- */

	// Rebuild nodes only when card geometry changes (not on text edits). Unchanged nodes keep
	// their object identity so Svelte Flow doesn't re-measure them.
	$effect(() => {
		const geo = boardStore.doc.cards.map((c) => ({
			id: c.id,
			type: c.type,
			x: c.x,
			y: c.y,
			w: c.w,
			h: CARD_META[c.type].resize === 'both' ? c.h : 0,
			z: c.z
		}));
		untrack(() => {
			const prev = new Map(nodes.map((n) => [n.id, n]));
			const select = boardStore.pendingSelection;
			boardStore.pendingSelection = null;
			nodes = geo.map((g) => {
				const p = prev.get(g.id);
				const selected = select ? select.includes(g.id) : (p?.selected ?? false);
				if (
					p &&
					p.position.x === g.x &&
					p.position.y === g.y &&
					p.width === g.w &&
					(p.height ?? 0) === g.h &&
					p.zIndex === g.z &&
					p.selected === selected
				)
					return p;
				return {
					id: g.id,
					type: g.type,
					position: { x: g.x, y: g.y },
					width: g.w,
					height: g.h || undefined,
					zIndex: g.z,
					data: {},
					selected,
					measured: p?.measured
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
					onselect: () => void flow.fitView({ padding: 0.15, duration: 200 })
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
		if (single && CARD_META[single.type].editable)
			items.push({
				label: 'Edit',
				icon: Pencil,
				shortcut: 'Enter',
				onselect: () => (boardStore.editingId = single.id)
			});
		items.push(
			{
				label: 'Duplicate',
				icon: CopyPlus,
				shortcut: 'Ctrl+D',
				onselect: () => boardStore.duplicate(ids)
			},
			{ label: 'Copy', icon: Copy, shortcut: 'Ctrl+C', onselect: () => boardStore.copy(ids) },
			{ label: 'Cut', icon: Scissors, shortcut: 'Ctrl+X', onselect: () => boardStore.cut(ids) },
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
				onselect: () => boardStore.removeCards(ids)
			}
		);
		menu = { x: event.clientX, y: event.clientY, items, colors: ids };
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
		else if (mod && key === 'x') boardStore.cut(selectedIds);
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
			editorUi.toggle('briefOpen');
		} else if (e.shiftKey && e.code === 'Digit1') {
			void flow.fitView({ padding: 0.15, duration: 200 });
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
		fitView={!savedViewport && boardStore.doc.cards.length > 0}
		fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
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
		nodesConnectable={false}
		onlyRenderVisibleElements
		proOptions={{ hideAttribution: true }}
		onnodedragstop={({ nodes: dragged }) =>
			boardStore.moveCards(dragged.map((n) => ({ id: n.id, ...n.position })))}
		ondelete={({ nodes: gone, edges: goneEdges }) =>
			boardStore.removeCards(
				gone.map((n) => n.id),
				goneEdges.map((e) => e.id)
			)}
		onmoveend={(_, vp) => boardStore.saveViewport(vp)}
		onpanecontextmenu={({ event }) => paneMenu(event)}
		onnodecontextmenu={({ event, node }) => cardMenu(event, node.id)}
		onselectioncontextmenu={({ event, nodes: sel }) => sel[0] && cardMenu(event, sel[0].id)}
		onpaneclick={() => (boardStore.editingId = null)}
	>
		<Background variant={BackgroundVariant.Dots} gap={24} size={1.6} />
		<Controls showLock={false} />
		{#if boardStore.doc.cards.length}<MiniMap pannable zoomable />{/if}
	</SvelteFlow>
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
