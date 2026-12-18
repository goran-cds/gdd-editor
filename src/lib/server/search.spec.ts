import { describe, expect, it } from 'vitest';
import { fixture } from '../export/fixture.ts';
import { searchProject } from './search.ts';

describe('searchProject', () => {
	const { project, boards } = fixture();

	it('finds text in fields and cards, case-insensitively', () => {
		const hits = searchProject(project, boards, 'ROGUELITE');
		expect(hits).toHaveLength(1);
		expect(hits[0]).toMatchObject({ kind: 'field', fieldKey: 'genre', where: 'Overview' });
	});

	it('requires every term to match', () => {
		expect(searchProject(project, boards, 'speed safety')).toHaveLength(1);
		expect(searchProject(project, boards, 'speed nonsense')).toHaveLength(0);
	});

	it('finds cards on nested sub-boards with a breadcrumb', () => {
		const [hit] = searchProject(project, boards, 'jetpack');
		expect(hit).toMatchObject({ kind: 'checklist', where: 'Characters › Hero › Gear' });
		expect(hit.cardId).toBeTruthy();
	});

	it('finds table cells, link urls and sub-board titles', () => {
		expect(searchProject(project, boards, 'dash').map((h) => h.fieldKey)).toEqual(['controlMap']);
		expect(searchProject(project, boards, 'example.com/refs')[0].kind).toBe('link');
		expect(searchProject(project, boards, 'gear').some((h) => h.kind === 'board')).toBe(true);
	});

	it('makes short snippets around the match', () => {
		const [hit] = searchProject(project, boards, 'collapsing');
		expect(hit.snippet).toContain('collapsing');
		expect(hit.snippet.length).toBeLessThanOrEqual(122);
	});

	it('returns nothing for an empty query', () => {
		expect(searchProject(project, boards, '   ')).toEqual([]);
	});
});
