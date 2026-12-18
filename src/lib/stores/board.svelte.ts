/**
 * The board being edited: its content, all mutations, undo/redo history and autosave.
 *
 * Every user-visible change goes through `change()`, which records an undo snapshot and
 * schedules a save. Measurements (e.g. a note growing taller) use `silent()`: no undo step.
 */
import { api, ApiError } from '../api.ts';
import { cloneCard, createCard, nowIso } from '../model/factory.ts';
import { newEdgeId } from '../model/ids.ts';
import type {
	Board,
	BoardContent,
	Card,
	CardColor,
	CardOf,
	CardType,
	Edge,
	FieldValue,
	Viewport
} from '../model/types.ts';
import { editorUi, type SaveStatus } from './editor.svelte.ts';
import { History } from './history.ts';
import { projectStore } from './project.svelte.ts';

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;

/** In-app clipboard, shared across boards. */
let clipboard: { cards: Card[]; edges: Edge[] } | null = null;

const emptyContent = (): BoardContent => ({
	title: '',
	fields: {},
	cards: [],
	edges: [],
	outline: { order: [], excluded: [] }
});

class BoardStore {
	slug = $state('');
	id = $state('');
	sectionId = $state('');
	parentBoardId = $state<string | null>(null);
	doc = $state<BoardContent>(emptyContent());
	loaded = $state(false);

	/** Card currently in text-editing mode (only one at a time). */
	editingId = $state<string | null>(null);
	/** Ids to select once the canvas rebuilds its nodes (new / pasted cards). */
	pendingSelection = $state<string[] | null>(null);

	canUndo = $state(false);
	canRedo = $state(false);

	private revision = 0;
	private history = new History<BoardContent>();
	private saveTimer: ReturnType<typeof setTimeout> | null = null;
	private saving: Promise<void> | null = null;
	private dirty = false;

	/* ---------------------------------------------------------------- load ---- */

	async open(slug: string, board: Board) {
		await this.flush();
		this.slug = slug;
		this.id = board.id;
		this.sectionId = board.sectionId;
		this.parentBoardId = board.parentBoardId;
		this.revision = board.revision;
		this.doc = {
			title: board.title,
			fields: board.fields,
			cards: board.cards,
			edges: board.edges,
			outline: board.outline
		};
		this.history.clear();
		this.syncHistoryFlags();
		this.editingId = null;
		this.pendingSelection = null;
		this.dirty = false;
		editorUi.saveStatus = 'saved';
		editorUi.saveError = null;
		this.loaded = true;
	}

	/* ------------------------------------------------------------- changes ---- */

	private snapshot(): BoardContent {
		return $state.snapshot<BoardContent>(this.doc);
	}

	/** Apply a user change: records undo history (coalescing by key) and schedules a save. */
	change(mutate: (doc: BoardContent) => void, coalesceKey?: string) {
		this.history.record(() => this.snapshot(), coalesceKey);
		mutate(this.doc);
		this.syncHistoryFlags();
		this.scheduleSave();
	}

	/** Apply a change that shouldn't be undoable (measurements). Saved with the next save. */
	silent(mutate: (doc: BoardContent) => void) {
		mutate(this.doc);
	}

	breakCoalescing() {
		this.history.breakCoalescing();
	}

	undo() {
		const prev = this.history.undo(this.snapshot());
		if (!prev) return;
		this.doc = prev;
		this.editingId = null;
		this.syncHistoryFlags();
		this.scheduleSave();
	}

	redo() {
		const next = this.history.redo(this.snapshot());
		if (!next) return;
		this.doc = next;
		this.editingId = null;
		this.syncHistoryFlags();
		this.scheduleSave();
	}

	private syncHistoryFlags() {
		this.canUndo = this.history.canUndo;
		this.canRedo = this.history.canRedo;
	}

	/* --------------------------------------------------------------- cards ---- */

	card(id: string): Card | undefined {
		return this.doc.cards.find((c) => c.id === id);
	}

	get topZ() {
		return this.doc.cards.reduce((m, c) => Math.max(m, c.z), 0);
	}

	addCard<T extends CardType>(
		type: T,
		x: number,
		y: number,
		data?: Partial<CardOf<T>['data']>,
		opts: { edit?: boolean; size?: { w: number; h: number } } = {}
	): CardOf<T> {
		const card = createCard(type, x, y, data as never, this.topZ + 1);
		if (opts.size) Object.assign(card, opts.size);
		this.change((d) => {
			d.cards.push(card);
		});
		this.pendingSelection = [card.id];
		if (opts.edit) this.editingId = card.id;
		return card;
	}

	updateCard(id: string, patch: Partial<Card>, coalesceKey?: string) {
		this.change((d) => {
			const c = d.cards.find((x) => x.id === id);
			if (c) Object.assign(c, patch);
		}, coalesceKey);
	}

	/** Update a card's `data` fields. Typing passes a coalesce key so one burst = one undo step. */
	updateData<T extends Card>(id: string, patch: Partial<T['data']>, coalesceKey?: string) {
		this.change((d) => {
			const c = d.cards.find((x) => x.id === id);
			if (c) Object.assign(c.data, patch);
		}, coalesceKey);
	}

	moveCards(positions: { id: string; x: number; y: number }[]) {
		const moved = positions.filter((p) => {
			const c = this.card(p.id);
			return c && (Math.round(p.x) !== c.x || Math.round(p.y) !== c.y);
		});
		if (!moved.length) return;
		this.change((d) => {
			for (const p of moved) {
				const c = d.cards.find((x) => x.id === p.id);
				if (c) {
					c.x = Math.round(p.x);
					c.y = Math.round(p.y);
				}
			}
		});
	}

	removeCards(ids: string[], edgeIds: string[] = []) {
		const set = new Set(ids);
		const edgeSet = new Set(edgeIds);
		if (!set.size && !edgeSet.size) return;
		if (this.editingId && set.has(this.editingId)) this.editingId = null;
		this.change((d) => {
			d.cards = d.cards.filter((c) => !set.has(c.id));
			// Free cards that were stacked in a removed column.
			for (const c of d.cards) if (c.columnId && set.has(c.columnId)) c.columnId = null;
			d.edges = d.edges.filter(
				(e) => !edgeSet.has(e.id) && !set.has(e.source) && !set.has(e.target)
			);
			d.outline.order = d.outline.order.filter((id) => !set.has(id));
			d.outline.excluded = d.outline.excluded.filter((id) => !set.has(id));
		});
	}

	setColor(ids: string[], color: CardColor) {
		this.change((d) => {
			for (const c of d.cards) if (ids.includes(c.id)) c.color = color;
		});
	}

	bringToFront(ids: string[]) {
		let z = this.topZ;
		this.change((d) => {
			for (const c of d.cards) if (ids.includes(c.id)) c.z = ++z;
		});
	}

	sendToBack(ids: string[]) {
		let z = this.doc.cards.reduce((m, c) => Math.min(m, c.z), 0);
		this.change((d) => {
			for (const c of d.cards) if (ids.includes(c.id)) c.z = --z;
		});
	}

	/** Duplicate cards (and the edges between them). Returns the new ids. */
	duplicate(ids: string[]): string[] {
		const data = this.extract(ids);
		return this.insert(data, 24, 24);
	}

	/* ---------------------------------------------------------- clipboard ---- */

	private extract(ids: string[]) {
		const set = new Set(ids);
		// Include cards stacked in selected columns.
		for (const c of this.doc.cards) if (c.columnId && set.has(c.columnId)) set.add(c.id);
		return {
			cards: this.snapshot().cards.filter((c) => set.has(c.id)),
			edges: this.snapshot().edges.filter((e) => set.has(e.source) && set.has(e.target))
		};
	}

	private insert(data: { cards: Card[]; edges: Edge[] }, dx: number, dy: number): string[] {
		if (!data.cards.length) return [];
		const idMap = new Map<string, string>();
		let z = this.topZ;
		const cards = data.cards.map((c) => {
			const copy = cloneCard(c, dx, dy);
			copy.z = ++z;
			idMap.set(c.id, copy.id);
			return copy;
		});
		for (const c of cards) {
			if (c.columnId) c.columnId = idMap.get(c.columnId) ?? null;
			// Sub-board cards are copied as links to the same board.
		}
		const edges = data.edges.map((e) => ({
			...e,
			id: newEdgeId(),
			source: idMap.get(e.source) ?? e.source,
			target: idMap.get(e.target) ?? e.target
		}));
		this.change((d) => {
			d.cards.push(...cards);
			d.edges.push(...edges);
		});
		const topLevel = cards.filter((c) => !c.columnId || !idMap.has(c.columnId)).map((c) => c.id);
		this.pendingSelection = topLevel;
		return topLevel;
	}

	copy(ids: string[]) {
		if (ids.length) clipboard = this.extract(ids);
	}

	cut(ids: string[]) {
		this.copy(ids);
		this.removeCards(ids);
	}

	get hasClipboard() {
		return clipboard !== null && clipboard.cards.length > 0;
	}

	/** Paste the clipboard; when `at` is given, the pasted group's top-left lands there. */
	paste(at?: { x: number; y: number }): string[] {
		if (!clipboard?.cards.length) return [];
		const minX = Math.min(...clipboard.cards.map((c) => c.x));
		const minY = Math.min(...clipboard.cards.map((c) => c.y));
		const [dx, dy] = at ? [at.x - minX, at.y - minY] : [32, 32];
		return this.insert(clipboard, dx, dy);
	}

	/* ------------------------------------------------------- edges/fields ---- */

	addEdge(
		source: string,
		target: string,
		sourceHandle?: string | null,
		targetHandle?: string | null
	) {
		if (source === target) return;
		if (this.doc.edges.some((e) => e.source === source && e.target === target)) return;
		this.change((d) => {
			d.edges.push({ id: newEdgeId(), source, target, sourceHandle, targetHandle });
		});
	}

	updateEdge(id: string, patch: Partial<Edge>, coalesceKey?: string) {
		this.change((d) => {
			const e = d.edges.find((x) => x.id === id);
			if (e) Object.assign(e, patch);
		}, coalesceKey);
	}

	setField(key: string, value: FieldValue, coalesceKey?: string) {
		this.change((d) => {
			d.fields[key] = value;
		}, coalesceKey);
	}

	setTitle(title: string) {
		this.change((d) => {
			d.title = title;
		}, 'title');
		projectStore.patchBoardSummary(this.id, { title });
	}

	/* ------------------------------------------------------------ autosave ---- */

	private scheduleSave(delay = SAVE_DELAY) {
		this.dirty = true;
		if (editorUi.saveStatus !== 'conflict') editorUi.saveStatus = 'unsaved';
		if (this.saveTimer) clearTimeout(this.saveTimer);
		this.saveTimer = setTimeout(() => void this.flush(), delay);
	}

	/** Save now if there are unsaved changes; resolves when the board is persisted (or failed). */
	async flush(): Promise<void> {
		if (this.saveTimer) {
			clearTimeout(this.saveTimer);
			this.saveTimer = null;
		}
		if (this.saving) {
			await this.saving;
			if (this.dirty) return this.flush();
			return;
		}
		if (!this.dirty || !this.loaded || editorUi.saveStatus === 'conflict') return;

		const slug = this.slug;
		const id = this.id;
		const content = this.snapshot();
		this.dirty = false;
		editorUi.saveStatus = 'saving';

		this.saving = (async () => {
			try {
				const { revision } = await api.saveBoard(slug, id, this.revision, content);
				if (this.id === id) this.revision = revision;
				editorUi.saveError = null;
				editorUi.saveStatus = this.dirty ? 'unsaved' : 'saved';
				if (projectStore.project) projectStore.project.updatedAt = nowIso();
				projectStore.patchBoardSummary(id, { cardCount: content.cards.length });
			} catch (err) {
				this.dirty = true;
				if (err instanceof ApiError && err.status === 409) {
					editorUi.saveStatus = 'conflict';
					editorUi.saveError =
						'This board was changed in another tab or window. Reload to get the latest version.';
				} else {
					editorUi.saveStatus = 'error';
					editorUi.saveError = err instanceof Error ? err.message : String(err);
					if (this.id === id) this.scheduleSave(RETRY_DELAY);
				}
			} finally {
				this.saving = null;
			}
		})();
		await this.saving;
		// (status may have changed while awaiting)
		if (this.dirty && this.id === id && (editorUi.saveStatus as SaveStatus) === 'unsaved')
			this.scheduleSave();
	}

	get hasUnsavedChanges() {
		return this.dirty || this.saving !== null;
	}

	/* ------------------------------------------------------------ viewport ---- */

	private viewportKey() {
		return `gdd-viewport:${this.slug}/${this.id}`;
	}

	/** Viewport is a per-browser view preference, kept out of the board file (no git noise). */
	loadViewport(): Viewport | null {
		try {
			const v = JSON.parse(localStorage.getItem(this.viewportKey()) ?? 'null') as Viewport | null;
			return v && Number.isFinite(v.x) && Number.isFinite(v.zoom) ? v : null;
		} catch {
			return null;
		}
	}

	saveViewport(v: Viewport) {
		localStorage.setItem(this.viewportKey(), JSON.stringify(v));
	}
}

export const boardStore = new BoardStore();
