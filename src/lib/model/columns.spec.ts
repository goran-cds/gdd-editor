import { describe, expect, it } from 'vitest';
import {
	COLUMN_GAP,
	COLUMN_HEADER,
	COLUMN_MIN_H,
	COLUMN_PAD,
	columnChildren,
	insertionIndex,
	layoutColumns,
	placeInColumn
} from './columns.ts';
import { createCard } from './factory.ts';
import type { Card } from './types.ts';

function setup() {
	const col = createCard('column', 100, 50);
	col.w = 300;
	const a = createCard('note', 0, 0);
	const b = createCard('note', 0, 0);
	a.h = 60;
	b.h = 100;
	const free = createCard('heading', 500, 500);
	const cards: Card[] = [col, a, b, free];
	placeInColumn(cards, a.id, col.id, 0);
	placeInColumn(cards, b.id, col.id, 1);
	return { cards, col, a, b, free };
}

describe('layoutColumns', () => {
	it('stacks children and sizes the column', () => {
		const { cards, col, a, b, free } = setup();
		const l = layoutColumns(cards);
		expect(l.get(a.id)).toEqual({
			x: 100 + COLUMN_PAD,
			y: 50 + COLUMN_HEADER,
			w: 300 - 2 * COLUMN_PAD,
			h: 60
		});
		expect(l.get(b.id)?.y).toBe(50 + COLUMN_HEADER + 60 + COLUMN_GAP);
		expect(l.get(col.id)?.h).toBe(COLUMN_HEADER + 60 + COLUMN_GAP + 100 + COLUMN_PAD);
		expect(l.has(free.id)).toBe(false);
	});

	it('gives empty columns a minimum height', () => {
		const col = createCard('column', 0, 0);
		expect(layoutColumns([col]).get(col.id)?.h).toBe(COLUMN_MIN_H);
	});
});

describe('placeInColumn', () => {
	it('inserts at an index and renumbers', () => {
		const { cards, col, a, b, free } = setup();
		placeInColumn(cards, free.id, col.id, 1);
		expect(columnChildren(cards, col.id).map((c) => c.id)).toEqual([a.id, free.id, b.id]);
		expect(columnChildren(cards, col.id).map((c) => c.columnIndex)).toEqual([0, 1, 2]);
	});

	it('removes from a column and renumbers the rest', () => {
		const { cards, col, a, b } = setup();
		placeInColumn(cards, a.id, null);
		expect(a.columnId).toBeNull();
		expect(columnChildren(cards, col.id).map((c) => [c.id, c.columnIndex])).toEqual([[b.id, 0]]);
	});

	it('never nests columns', () => {
		const { cards, col } = setup();
		const other = createCard('column', 0, 0);
		cards.push(other);
		placeInColumn(cards, other.id, col.id, 0);
		expect(other.columnId).toBeNull();
	});
});

describe('insertionIndex', () => {
	it('finds the slot from a vertical position', () => {
		const { cards, col } = setup();
		const top = 50 + COLUMN_HEADER;
		expect(insertionIndex(cards, col.id, top)).toBe(0);
		expect(insertionIndex(cards, col.id, top + 45)).toBe(1);
		expect(insertionIndex(cards, col.id, top + 1000)).toBe(2);
	});
});
