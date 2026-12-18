/**
 * Column layout: cards stacked in a column card are positioned automatically, top to bottom
 * in `columnIndex` order, and the column grows to fit them. Pure functions, no UI.
 */
import type { Card } from './types.ts';

export const COLUMN_HEADER = 46;
export const COLUMN_PAD = 10;
export const COLUMN_GAP = 8;
export const COLUMN_MIN_H = 120;

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Children of a column in stacking order. */
export function columnChildren(cards: Card[], columnId: string): Card[] {
	return cards
		.filter((c) => c.columnId === columnId)
		.sort((a, b) => (a.columnIndex ?? 0) - (b.columnIndex ?? 0));
}

/**
 * Compute the rectangle of every column and every stacked card. Cards not in a column (or whose
 * column no longer exists) are not included.
 */
export function layoutColumns(cards: Card[]): Map<string, Rect> {
	const out = new Map<string, Rect>();
	for (const col of cards) {
		if (col.type !== 'column') continue;
		let y = col.y + COLUMN_HEADER;
		const innerW = col.w - COLUMN_PAD * 2;
		for (const child of columnChildren(cards, col.id)) {
			out.set(child.id, { x: col.x + COLUMN_PAD, y, w: innerW, h: child.h });
			y += child.h + COLUMN_GAP;
		}
		const contentBottom = y - (y > col.y + COLUMN_HEADER ? COLUMN_GAP : 0) + COLUMN_PAD;
		out.set(col.id, {
			x: col.x,
			y: col.y,
			w: col.w,
			h: Math.max(COLUMN_MIN_H, contentBottom - col.y)
		});
	}
	return out;
}

/** Index at which a card whose vertical centre is `centerY` should be inserted into a column. */
export function insertionIndex(cards: Card[], columnId: string, centerY: number, exclude?: string) {
	const layout = layoutColumns(cards);
	const children = columnChildren(cards, columnId).filter((c) => c.id !== exclude);
	for (let i = 0; i < children.length; i++) {
		const r = layout.get(children[i].id);
		if (r && centerY < r.y + r.h / 2) return i;
	}
	return children.length;
}

/**
 * Put `cardId` into `columnId` at `index` (or take it out when columnId is null) and renumber the
 * affected columns so indices are 0..n-1. Mutates `cards`.
 */
export function placeInColumn(cards: Card[], cardId: string, columnId: string | null, index = 0) {
	const card = cards.find((c) => c.id === cardId);
	if (!card || card.type === 'column') return;
	const previous = card.columnId ?? null;
	card.columnId = columnId;
	if (columnId) {
		const siblings = columnChildren(cards, columnId).filter((c) => c.id !== cardId);
		siblings.splice(Math.max(0, Math.min(index, siblings.length)), 0, card);
		siblings.forEach((c, i) => (c.columnIndex = i));
	} else {
		delete card.columnIndex;
	}
	if (previous && previous !== columnId)
		columnChildren(cards, previous).forEach((c, i) => (c.columnIndex = i));
}
