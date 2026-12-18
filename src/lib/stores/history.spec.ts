import { describe, expect, it } from 'vitest';
import { History } from './history.ts';

function setup() {
	let t = 0;
	const h = new History<number>(3, 1000, () => t);
	return { h, advance: (ms: number) => (t += ms) };
}

describe('History', () => {
	it('undoes and redoes', () => {
		const { h } = setup();
		h.record(1);
		h.record(2);
		expect(h.undo(3)).toBe(2);
		expect(h.undo(2)).toBe(1);
		expect(h.undo(1)).toBeUndefined();
		expect(h.redo(1)).toBe(2);
		expect(h.redo(2)).toBe(3);
		expect(h.canRedo).toBe(false);
	});

	it('coalesces rapid changes with the same key', () => {
		const { h, advance } = setup();
		expect(h.record(0, 'type:c1')).toBe(true);
		advance(200);
		expect(h.record(1, 'type:c1')).toBe(false);
		advance(200);
		expect(h.record(2, 'type:c2')).toBe(true);
		advance(2000);
		expect(h.record(3, 'type:c2')).toBe(true);
		expect(h.undo(4)).toBe(3);
		expect(h.undo(3)).toBe(2);
		expect(h.undo(2)).toBe(0);
	});

	it('a new change clears the redo stack', () => {
		const { h } = setup();
		h.record(1);
		h.undo(2);
		h.record(1);
		expect(h.canRedo).toBe(false);
	});

	it('caps the number of steps', () => {
		const { h } = setup();
		for (let i = 0; i < 10; i++) h.record(i);
		expect(h.undo(10)).toBe(9);
		expect(h.undo(9)).toBe(8);
		expect(h.undo(8)).toBe(7);
		expect(h.undo(7)).toBeUndefined();
	});

	it('breakCoalescing starts a new step', () => {
		const { h } = setup();
		h.record(0, 'k');
		h.breakCoalescing();
		expect(h.record(1, 'k')).toBe(true);
	});
});
