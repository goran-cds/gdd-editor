/** Export order of cards on a freeform board. */
import { columnChildren } from '../model/columns.ts';
import type { Card, Outline } from '../model/types.ts';

/**
 * Reading order: cards are grouped into rows (a card joins the current row when it starts within
 * the upper half of the row's first card), rows go top → bottom, cards in a row left → right.
 */
export function readingOrder<T extends Pick<Card, 'id' | 'x' | 'y' | 'h'>>(cards: T[]): T[] {
	const sorted = [...cards].sort((a, b) => a.y - b.y || a.x - b.x);
	const rows: T[][] = [];
	let rowTop = -Infinity;
	let rowBand = 0;
	for (const c of sorted) {
		const h = Math.max(c.h, 1);
		if (rows.length && c.y < rowTop + rowBand) {
			rows[rows.length - 1].push(c);
		} else {
			rows.push([c]);
			rowTop = c.y;
			rowBand = Math.max(24, h / 2);
		}
	}
	return rows.flatMap((row) => row.sort((a, b) => a.x - b.x || a.y - b.y));
}

/** Top-level cards (not stacked in a column) of a board, in export order, excluding excluded ones. */
export function exportOrder(cards: Card[], outline: Outline): Card[] {
	const byId = new Map(cards.map((c) => [c.id, c]));
	const excluded = new Set(outline.excluded);
	const topLevel = cards.filter((c) => !c.columnId || !byId.has(c.columnId));
	const natural = readingOrder(topLevel);
	const pinned = outline.order
		.map((id) => byId.get(id))
		.filter((c): c is Card => !!c && topLevel.includes(c));
	const rest = natural.filter((c) => !pinned.includes(c));
	return [...pinned, ...rest].filter((c) => !excluded.has(c.id));
}

/** Children of a column in export order (excluded ones dropped). */
export function columnExportOrder(cards: Card[], columnId: string, outline: Outline): Card[] {
	const excluded = new Set(outline.excluded);
	return columnChildren(cards, columnId).filter((c) => !excluded.has(c.id));
}
