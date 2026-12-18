import { describe, expect, it } from 'vitest';
import { briefProgress } from './brief.ts';

describe('briefProgress', () => {
	it('counts only non-empty fields of the right type', () => {
		expect(briefProgress('ui', {})).toEqual({ filled: 0, total: 4 });
		expect(
			briefProgress('ui', {
				menus: { type: 'list', items: ['Main menu'] },
				hud: { type: 'list', items: [''] },
				principles: { type: 'text', value: 'wrong type' }
			})
		).toEqual({ filled: 1, total: 4 });
	});
});
