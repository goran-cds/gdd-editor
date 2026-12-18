/**
 * Light structural validation of data coming from the client before it is written to disk.
 * The client is our own UI, so this guards against bugs and malformed files, not attackers;
 * the one hard rule is that anything used as a file name must be a safe id.
 */
import { isSafeId } from './ids.ts';
import {
	CARD_COLORS,
	CARD_TYPES,
	type BoardContent,
	type Card,
	type Edge,
	type FieldValue,
	type Outline,
	type Section,
	type SectionKind,
	type Viewport
} from './types.ts';

export class InvalidDataError extends Error {}

function fail(msg: string): never {
	throw new InvalidDataError(msg);
}

const isObj = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const strArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

const SECTION_KINDS: readonly SectionKind[] = [
	'overview',
	'core-loop',
	'mechanics',
	'controls',
	'world',
	'characters',
	'art-audio',
	'ui',
	'scope',
	'custom'
];

export function validateSections(value: unknown): Section[] {
	if (!Array.isArray(value)) fail('sections must be an array');
	const seen = new Set<string>();
	return (value as unknown[]).map((s, i) => {
		if (!isObj(s)) return fail(`sections[${i}] must be an object`);
		if (!isSafeId(s.id)) fail(`sections[${i}].id is not a safe id`);
		if (seen.has(s.id)) fail(`duplicate section id ${String(s.id)}`);
		seen.add(s.id);
		if (!isStr(s.title) || !s.title.trim()) fail(`sections[${i}].title is required`);
		if (!SECTION_KINDS.includes(s.kind as SectionKind)) fail(`sections[${i}].kind is invalid`);
		return {
			id: s.id,
			title: s.title.trim().slice(0, 80),
			kind: s.kind as SectionKind,
			icon: isStr(s.icon) ? s.icon : 'file-text',
			hidden: s.hidden === true
		};
	});
}

function validateCard(c: unknown, i: number): Card {
	if (!isObj(c)) return fail(`cards[${i}] must be an object`);
	if (!isSafeId(c.id)) fail(`cards[${i}].id is not a safe id`);
	if (!CARD_TYPES.includes(c.type as Card['type'])) fail(`cards[${i}].type is invalid`);
	for (const k of ['x', 'y', 'w', 'h', 'z'] as const)
		if (!isNum(c[k])) fail(`cards[${i}].${k} must be a number`);
	if (c.color !== undefined && !CARD_COLORS.includes(c.color as never))
		fail(`cards[${i}].color is invalid`);
	if (!isObj(c.data)) fail(`cards[${i}].data must be an object`);
	const d = c.data;
	switch (c.type) {
		case 'note':
			if (!isObj(d.doc) || d.doc.type !== 'doc') fail(`cards[${i}] note needs a doc`);
			break;
		case 'heading':
			if (!isStr(d.text)) fail(`cards[${i}] heading needs text`);
			break;
		case 'image':
		case 'audio':
			if (!isStr(d.src)) fail(`cards[${i}] needs src`);
			break;
		case 'checklist':
			if (!Array.isArray(d.items)) fail(`cards[${i}] checklist needs items`);
			break;
		case 'table':
			if (!strArr(d.columns) || !Array.isArray(d.rows) || !d.rows.every(strArr))
				fail(`cards[${i}] table needs columns and rows of strings`);
			break;
		case 'link':
			if (!isStr(d.url)) fail(`cards[${i}] link needs url`);
			break;
		case 'swatch':
			if (!Array.isArray(d.colors)) fail(`cards[${i}] swatch needs colors`);
			break;
		case 'column':
			if (!isStr(d.title)) fail(`cards[${i}] column needs title`);
			break;
		case 'board':
			if (!isSafeId(d.boardId)) fail(`cards[${i}] board needs a safe boardId`);
			break;
	}
	return c as unknown as Card;
}

function validateEdge(e: unknown, i: number): Edge {
	if (!isObj(e)) return fail(`edges[${i}] must be an object`);
	if (!isSafeId(e.id) || !isStr(e.source) || !isStr(e.target))
		fail(`edges[${i}] needs id, source, target`);
	return e as unknown as Edge;
}

function validateField(key: string, v: unknown): FieldValue {
	if (!isObj(v) || !isStr(v.type)) return fail(`fields.${key} must have a type`);
	const ok =
		(v.type === 'text' && isStr(v.value)) ||
		(v.type === 'longtext' && isObj(v.doc)) ||
		(v.type === 'tags' && strArr(v.values)) ||
		(v.type === 'list' && strArr(v.items)) ||
		(v.type === 'checklist' && Array.isArray(v.items)) ||
		(v.type === 'table' && strArr(v.columns) && Array.isArray(v.rows) && v.rows.every(strArr)) ||
		(v.type === 'swatches' && Array.isArray(v.colors));
	if (!ok) fail(`fields.${key} is malformed`);
	return v as unknown as FieldValue;
}

export function validateBoardContent(value: unknown): BoardContent & { viewport?: Viewport } {
	if (!isObj(value)) return fail('board must be an object');
	if (!isStr(value.title)) fail('board.title must be a string');
	if (!isObj(value.fields)) fail('board.fields must be an object');
	if (!Array.isArray(value.cards)) fail('board.cards must be an array');
	if (!Array.isArray(value.edges)) fail('board.edges must be an array');
	const outline = value.outline as Outline | undefined;
	if (!isObj(outline) || !strArr(outline.order) || !strArr(outline.excluded))
		fail('board.outline must have order and excluded arrays');

	const cards = value.cards.map(validateCard);
	const ids = new Set<string>();
	for (const c of cards) {
		if (ids.has(c.id)) fail(`duplicate card id ${c.id}`);
		ids.add(c.id);
	}
	const fields = Object.fromEntries(
		Object.entries(value.fields).map(([k, v]) => [k, validateField(k, v)])
	);
	const vp = value.viewport;
	const viewport =
		isObj(vp) && isNum(vp.x) && isNum(vp.y) && isNum(vp.zoom)
			? { x: vp.x, y: vp.y, zoom: vp.zoom }
			: undefined;

	return {
		title: value.title.slice(0, 120),
		fields,
		cards,
		edges: value.edges.map(validateEdge),
		outline: { order: [...outline.order], excluded: [...outline.excluded] },
		viewport
	};
}
