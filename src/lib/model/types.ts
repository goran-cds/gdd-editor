/**
 * GDD Editor data model. These shapes are what is stored on disk (projects/<slug>/…) and sent over the API.
 * Bump SCHEMA_VERSION and add a step in migrate.ts whenever a stored shape changes incompatibly.
 */

export const SCHEMA_VERSION = 1;

/* ------------------------------------------------------------------ project ---- */

export type SectionKind =
	| 'overview'
	| 'core-loop'
	| 'mechanics'
	| 'controls'
	| 'world'
	| 'characters'
	| 'art-audio'
	| 'ui'
	| 'scope'
	| 'custom';

export interface Section {
	/** Also the id of the section's root board. */
	id: string;
	title: string;
	kind: SectionKind;
	/** Lucide icon name (see components/layout/SectionIcon). */
	icon: string;
	hidden: boolean;
}

export interface Project {
	schemaVersion: number;
	id: string;
	slug: string;
	name: string;
	createdAt: string;
	updatedAt: string;
	archived: boolean;
	/** Asset path relative to the project folder, e.g. "assets/3fa9….png". */
	cover: string | null;
	sections: Section[];
}

export type ProjectSummary = Pick<
	Project,
	'id' | 'slug' | 'name' | 'createdAt' | 'updatedAt' | 'archived' | 'cover'
> & { sectionCount: number };

/* -------------------------------------------------------------- rich text ---- */

/** Tiptap / ProseMirror JSON. */
export interface RichMark {
	type: string;
	attrs?: Record<string, unknown>;
}
export interface RichNode {
	type: string;
	attrs?: Record<string, unknown>;
	content?: RichNode[];
	text?: string;
	marks?: RichMark[];
}
export interface RichDoc extends RichNode {
	type: 'doc';
}

/* ------------------------------------------------------------------ cards ---- */

export const CARD_COLORS = [
	'none',
	'red',
	'orange',
	'yellow',
	'green',
	'blue',
	'purple',
	'gray'
] as const;
export type CardColor = (typeof CARD_COLORS)[number];

export interface ChecklistItem {
	id: string;
	text: string;
	done: boolean;
}

export interface Swatch {
	hex: string;
	name?: string;
}

interface CardBase {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	/** Stacking order; higher is on top. */
	z: number;
	color?: CardColor;
	/** Set when the card is stacked inside a column card. */
	columnId?: string | null;
	columnIndex?: number;
}

export interface NoteCard extends CardBase {
	type: 'note';
	data: { doc: RichDoc };
}
export interface HeadingCard extends CardBase {
	type: 'heading';
	data: { text: string; level: 1 | 2 };
}
export interface ImageCard extends CardBase {
	type: 'image';
	data: { src: string; caption?: string; alt?: string };
}
export interface AudioCard extends CardBase {
	type: 'audio';
	data: { src: string; caption?: string };
}
export interface ChecklistCard extends CardBase {
	type: 'checklist';
	data: { title?: string; items: ChecklistItem[] };
}
export interface TableCard extends CardBase {
	type: 'table';
	data: { title?: string; columns: string[]; rows: string[][] };
}
export interface LinkCard extends CardBase {
	type: 'link';
	data: { url: string; title?: string; description?: string };
}
export interface SwatchCard extends CardBase {
	type: 'swatch';
	data: { title?: string; colors: Swatch[] };
}
export interface ColumnCard extends CardBase {
	type: 'column';
	data: { title: string };
}
export interface BoardCard extends CardBase {
	type: 'board';
	data: { boardId: string; title: string };
}

export type Card =
	| NoteCard
	| HeadingCard
	| ImageCard
	| AudioCard
	| ChecklistCard
	| TableCard
	| LinkCard
	| SwatchCard
	| ColumnCard
	| BoardCard;

export type CardType = Card['type'];
export type CardOf<T extends CardType> = Extract<Card, { type: T }>;

export const CARD_TYPES: readonly CardType[] = [
	'note',
	'heading',
	'checklist',
	'table',
	'image',
	'audio',
	'link',
	'swatch',
	'column',
	'board'
];

export interface Edge {
	id: string;
	source: string;
	target: string;
	sourceHandle?: string | null;
	targetHandle?: string | null;
	label?: string;
}

/* ----------------------------------------------------------------- fields ---- */

export type FieldType = 'text' | 'longtext' | 'tags' | 'list' | 'checklist' | 'table' | 'swatches';

export type FieldValue =
	| { type: 'text'; value: string }
	| { type: 'longtext'; doc: RichDoc }
	| { type: 'tags'; values: string[] }
	| { type: 'list'; items: string[] }
	| { type: 'checklist'; items: ChecklistItem[] }
	| { type: 'table'; columns: string[]; rows: string[][] }
	| { type: 'swatches'; colors: Swatch[] };

export type FieldValueOf<T extends FieldType> = Extract<FieldValue, { type: T }>;

export interface FieldDef {
	key: string;
	label: string;
	type: FieldType;
	/** Short guidance shown under the label. */
	hint?: string;
	placeholder?: string;
	/** Default column headers for table fields. */
	columns?: string[];
	/** Suggestions offered by tags fields. */
	suggestions?: string[];
}

/* ------------------------------------------------------------------ board ---- */

export interface Viewport {
	x: number;
	y: number;
	zoom: number;
}

export interface Outline {
	/** Card ids in explicit export order; ids not listed follow in reading order. */
	order: string[];
	/** Card ids left out of the export. */
	excluded: string[];
}

export interface Board {
	schemaVersion: number;
	id: string;
	title: string;
	/** Section this board belongs to (root board: id === sectionId). */
	sectionId: string;
	parentBoardId: string | null;
	/** Incremented on every save; used to reject stale writes. */
	revision: number;
	viewport: Viewport;
	fields: Record<string, FieldValue>;
	cards: Card[];
	edges: Edge[];
	outline: Outline;
}

/** The part of a board the editor changes (and undo/redo snapshots). */
export type BoardContent = Pick<Board, 'title' | 'fields' | 'cards' | 'edges' | 'outline'>;
