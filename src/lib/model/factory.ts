import { newBoardId, newCardId, newItemId, newProjectId } from './ids.ts';
import { defaultSections } from './sections.ts';
import {
	SCHEMA_VERSION,
	type Board,
	type Card,
	type CardOf,
	type CardType,
	type FieldDef,
	type FieldValue,
	type Project,
	type RichDoc,
	type RichNode
} from './types.ts';

export const nowIso = () => new Date().toISOString();

export function createProject(name: string, slug: string): Project {
	const now = nowIso();
	return {
		schemaVersion: SCHEMA_VERSION,
		id: newProjectId(),
		slug,
		name: name.trim() || 'Untitled game',
		createdAt: now,
		updatedAt: now,
		archived: false,
		cover: null,
		sections: defaultSections()
	};
}

export function createBoard(opts: {
	id?: string;
	title: string;
	sectionId: string;
	parentBoardId?: string | null;
}): Board {
	return {
		schemaVersion: SCHEMA_VERSION,
		id: opts.id ?? newBoardId(),
		title: opts.title,
		sectionId: opts.sectionId,
		parentBoardId: opts.parentBoardId ?? null,
		revision: 0,
		viewport: { x: 0, y: 0, zoom: 1 },
		fields: {},
		cards: [],
		edges: [],
		outline: { order: [], excluded: [] }
	};
}

/* ------------------------------------------------------------------ cards ---- */

export const emptyDoc = (): RichDoc => ({ type: 'doc', content: [{ type: 'paragraph' }] });

export function docFromText(text: string): RichDoc {
	const paragraphs = text
		.split(/\n{2,}/)
		.map((p): RichNode =>
			p.trim() ? { type: 'paragraph', content: [{ type: 'text', text: p }] } : { type: 'paragraph' }
		);
	return { type: 'doc', content: paragraphs };
}

/** Default width/height per card type (canvas units). Notes etc. grow taller with content. */
export const CARD_SIZES: Record<CardType, { w: number; h: number }> = {
	note: { w: 260, h: 120 },
	heading: { w: 360, h: 64 },
	image: { w: 280, h: 220 },
	audio: { w: 300, h: 110 },
	checklist: { w: 260, h: 150 },
	table: { w: 440, h: 170 },
	link: { w: 280, h: 96 },
	swatch: { w: 280, h: 130 },
	column: { w: 300, h: 360 },
	board: { w: 200, h: 150 }
};

type CardData<T extends CardType> = CardOf<T>['data'];

function defaultData<T extends CardType>(type: T): CardData<T> {
	const data: { [K in CardType]: CardData<K> } = {
		note: { doc: emptyDoc() },
		heading: { text: 'Heading', level: 1 },
		image: { src: '', caption: '' },
		audio: { src: '', caption: '' },
		checklist: { title: '', items: [{ id: newItemId(), text: '', done: false }] },
		table: {
			title: '',
			columns: ['Column 1', 'Column 2'],
			rows: [
				['', ''],
				['', '']
			]
		},
		link: { url: '', title: '', description: '' },
		swatch: { title: '', colors: [{ hex: '#3b6df0' }, { hex: '#f0a43b' }, { hex: '#2f9e5c' }] },
		column: { title: 'Column' },
		board: { boardId: '', title: 'New board' }
	};
	return data[type] as CardData<T>;
}

export function createCard<T extends CardType>(
	type: T,
	x: number,
	y: number,
	data?: Partial<CardData<T>>,
	z = 0
): CardOf<T> {
	const size = CARD_SIZES[type];
	return {
		id: newCardId(),
		type,
		x: Math.round(x),
		y: Math.round(y),
		w: size.w,
		h: size.h,
		z,
		color: 'none',
		columnId: null,
		data: { ...defaultData(type), ...data }
	} as unknown as CardOf<T>;
}

/** Deep copy with fresh card/item ids (used for duplicate and paste). */
export function cloneCard(card: Card, dx = 24, dy = 24): Card {
	const copy = structuredClone(card);
	copy.id = newCardId();
	copy.x += dx;
	copy.y += dy;
	if (copy.type === 'checklist')
		copy.data.items = copy.data.items.map((i) => ({ ...i, id: newItemId() }));
	return copy;
}

/* ----------------------------------------------------------------- fields ---- */

export function emptyField(def: FieldDef): FieldValue {
	switch (def.type) {
		case 'text':
			return { type: 'text', value: '' };
		case 'longtext':
			return { type: 'longtext', doc: emptyDoc() };
		case 'tags':
			return { type: 'tags', values: [] };
		case 'list':
			return { type: 'list', items: [] };
		case 'checklist':
			return { type: 'checklist', items: [] };
		case 'table':
			return {
				type: 'table',
				columns: [...(def.columns ?? ['Column 1', 'Column 2'])],
				rows: []
			};
		case 'swatches':
			return { type: 'swatches', colors: [] };
	}
}

/** Plain text content of a rich doc (no formatting), paragraphs separated by newlines. */
export function docToPlainText(node: RichNode | undefined): string {
	if (!node) return '';
	if (node.type === 'text') return node.text ?? '';
	if (node.type === 'hardBreak') return '\n';
	const inner = (node.content ?? []).map(docToPlainText);
	const block = new Set([
		'doc',
		'bulletList',
		'orderedList',
		'taskList',
		'blockquote',
		'listItem',
		'taskItem'
	]);
	return inner.join(block.has(node.type) ? '\n' : '');
}

export function isDocEmpty(doc: RichDoc | undefined): boolean {
	if (!doc?.content?.length) return true;
	return docToPlainText(doc).trim() === '' && !JSON.stringify(doc).includes('"image"');
}

export function isFieldEmpty(value: FieldValue | undefined): boolean {
	if (!value) return true;
	switch (value.type) {
		case 'text':
			return value.value.trim() === '';
		case 'longtext':
			return isDocEmpty(value.doc);
		case 'tags':
			return value.values.length === 0;
		case 'list':
			return value.items.every((i) => i.trim() === '');
		case 'checklist':
			return value.items.every((i) => i.text.trim() === '');
		case 'table':
			return value.rows.every((r) => r.every((c) => c.trim() === ''));
		case 'swatches':
			return value.colors.length === 0;
	}
}
