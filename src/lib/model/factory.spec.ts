import { describe, expect, it } from 'vitest';
import { cloneCard, createCard, docFromText, docToPlainText, isFieldEmpty } from './factory.ts';
import { SAFE_ID, randomId } from './ids.ts';

describe('ids', () => {
	it('generates safe, prefixed, unique ids', () => {
		const ids = new Set(Array.from({ length: 500 }, () => randomId('c')));
		expect(ids.size).toBe(500);
		for (const id of ids) expect(id).toMatch(SAFE_ID);
	});
});

describe('cards', () => {
	it('creates cards with default size and data', () => {
		const c = createCard('table', 10.4, 20.6);
		expect(c).toMatchObject({ type: 'table', x: 10, y: 21, w: 440 });
		expect(c.data.columns).toHaveLength(2);
	});

	it('clones with new ids and an offset', () => {
		const c = createCard('checklist', 0, 0);
		const copy = cloneCard(c);
		expect(copy.id).not.toBe(c.id);
		expect(copy.x).toBe(24);
		if (copy.type !== 'checklist') throw new Error('type');
		expect(copy.data.items[0].id).not.toBe(c.data.items[0].id);
	});
});

describe('rich text helpers', () => {
	it('round-trips plain text', () => {
		expect(docToPlainText(docFromText('One\n\nTwo'))).toBe('One\nTwo');
	});
});

describe('isFieldEmpty', () => {
	it('detects empty values of every type', () => {
		expect(isFieldEmpty(undefined)).toBe(true);
		expect(isFieldEmpty({ type: 'text', value: '  ' })).toBe(true);
		expect(isFieldEmpty({ type: 'text', value: 'x' })).toBe(false);
		expect(isFieldEmpty({ type: 'longtext', doc: docFromText('') })).toBe(true);
		expect(isFieldEmpty({ type: 'tags', values: ['RPG'] })).toBe(false);
		expect(isFieldEmpty({ type: 'table', columns: ['A'], rows: [['']] })).toBe(true);
		expect(isFieldEmpty({ type: 'list', items: ['', 'x'] })).toBe(false);
	});
});
