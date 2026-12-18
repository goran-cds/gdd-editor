import { describe, expect, it } from 'vitest';
import { createCard, docFromText } from '../model/factory.ts';
import type { RichDoc } from '../model/types.ts';
import { escapeCell, escapeText } from './escape.ts';
import { fixture } from './fixture.ts';
import { anchor, boardPreview, buildMulti, buildSingle } from './gdd.ts';
import { edgesToMarkdown } from './mermaid.ts';
import { exportOrder, readingOrder } from './ordering.ts';
import { richToMarkdown } from './tiptapToMarkdown.ts';

describe('golden files', () => {
	it('single-file GDD', async () => {
		const out = buildSingle(fixture());
		expect(out.files.map((f) => f.path)).toEqual(['GDD.md']);
		expect(out.assets).toEqual(['0123456789abcdef.png', 'fedcba9876543210.ogg']);
		await expect(out.files[0].content).toMatchFileSnapshot('__golden__/single/GDD.md');
	});

	it('multi-file GDD', async () => {
		const out = buildMulti(fixture());
		expect(out.files.map((f) => f.path)).toEqual([
			'README.md',
			'sections/01-overview.md',
			'sections/02-core-loop.md',
			'sections/03-mechanics.md',
			'sections/04-controls.md',
			'sections/05-world-levels.md',
			'sections/06-characters.md',
			'sections/07-art-audio.md',
			'sections/08-scope-plan.md',
			'sections/09-narrative.md'
		]);
		for (const f of out.files)
			await expect(f.content).toMatchFileSnapshot(`__golden__/multi/${f.path}`);
	});

	it('is deterministic', () => {
		expect(buildSingle(fixture()).files[0].content).toBe(buildSingle(fixture()).files[0].content);
	});

	it('previews a single board', () => {
		const { project, boards } = fixture();
		const md = boardPreview({ project, boards }, 'core-loop');
		expect(md.startsWith('## Core loop\n')).toBe(true);
		expect(md).toContain('```mermaid');
	});
});

describe('exclusion', () => {
	it('drops excluded cards and arrows that touch them', () => {
		const { project, boards } = fixture();
		const loop = boards.find((b) => b.id === 'core-loop')!;
		const loot = loop.edges[1].target;
		loop.outline.excluded = [loot];
		const md = boardPreview({ project, boards }, 'core-loop');
		// "Loot" only remains in the Loop steps field, not as a card, node or arrow.
		expect(md.match(/Loot/g)).toHaveLength(1);
		expect(md).not.toContain('["Loot"]');
		expect(md).toContain('n1 -->|"finds enemy"| n2');
	});
});

describe('escaping', () => {
	it('escapes markdown syntax in plain text', () => {
		expect(escapeText('# not a heading\n- not a list\n1. nope\n*stars* and [link]')).toBe(
			'\\# not a heading\n\\- not a list\n1\\. nope\n\\*stars\\* and \\[link\\]'
		);
	});
	it('escapes table cells', () => {
		expect(escapeCell(' a | b\nc ')).toBe('a \\| b<br>c');
	});
});

describe('richToMarkdown', () => {
	const doc = (content: RichDoc['content']): RichDoc => ({ type: 'doc', content });

	it('keeps spaces outside emphasis and merges runs', () => {
		const md = richToMarkdown(
			doc([
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'a ' },
						{ type: 'text', text: 'bold ', marks: [{ type: 'bold' }] },
						{ type: 'text', text: 'text', marks: [{ type: 'bold' }] },
						{ type: 'text', text: '!' }
					]
				}
			]),
			{ depth: 2 }
		);
		expect(md).toBe('a **bold text**!');
	});

	it('maps note headings below the surrounding depth and caps at H6', () => {
		const h = (level: number) =>
			doc([{ type: 'heading', attrs: { level }, content: [{ type: 'text', text: 'T' }] }]);
		expect(richToMarkdown(h(1), { depth: 2 })).toBe('### T');
		expect(richToMarkdown(h(3), { depth: 5 })).toBe('**T**');
	});

	it('renders ordered lists, quotes, code blocks and hard breaks', () => {
		const md = richToMarkdown(
			doc([
				{
					type: 'orderedList',
					attrs: { start: 3 },
					content: [
						{
							type: 'listItem',
							content: [{ type: 'paragraph', content: [{ type: 'text', text: 'c' }] }]
						},
						{
							type: 'listItem',
							content: [{ type: 'paragraph', content: [{ type: 'text', text: 'd' }] }]
						}
					]
				},
				{
					type: 'blockquote',
					content: [{ type: 'paragraph', content: [{ type: 'text', text: 'q' }] }]
				},
				{
					type: 'codeBlock',
					attrs: { language: 'gd' },
					content: [{ type: 'text', text: 'func _ready():' }]
				},
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'one' },
						{ type: 'hardBreak' },
						{ type: 'text', text: 'two' }
					]
				}
			]),
			{ depth: 1 }
		);
		expect(md).toBe('3. c\n4. d\n\n> q\n\n```gd\nfunc _ready():\n```\n\none\\\ntwo');
	});

	it('returns empty string for an empty doc', () => {
		expect(richToMarkdown(docFromText(''), { depth: 1 })).toBe('');
	});
});

describe('ordering', () => {
	const card = (id: string, x: number, y: number, h = 50) => ({ id, x, y, h });

	it('reads rows top to bottom, left to right', () => {
		const order = readingOrder([
			card('c', 400, 10),
			card('a', 0, 0),
			card('b', 200, 20),
			card('d', 0, 200),
			card('e', 300, 190)
		]);
		expect(order.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
	});

	it('applies outline overrides and exclusions', () => {
		const a = createCard('note', 0, 0);
		const b = createCard('note', 100, 0);
		const c = createCard('note', 200, 0);
		const order = exportOrder([a, b, c], { order: [c.id], excluded: [b.id] });
		expect(order.map((x) => x.id)).toEqual([c.id, a.id]);
	});
});

describe('mermaid', () => {
	it('quotes labels with special characters', () => {
		const a = createCard('note', 0, 0, { doc: docFromText('Say "hi" <now>') });
		const b = createCard('heading', 100, 0, { text: 'B' });
		const md = edgesToMarkdown(
			[{ id: 'e', source: a.id, target: b.id, label: 'go "now"' }],
			[a, b],
			[a.id, b.id]
		);
		expect(md).toContain('n1["Say #quot;hi#quot; #lt;now#gt;"]');
		expect(md).toContain('n1 -->|"go #quot;now#quot;"| n2');
		expect(md).toContain('- Say "hi" \\<now\\> → B (go "now")');
	});

	it('ignores edges to missing cards', () => {
		const a = createCard('note', 0, 0);
		expect(edgesToMarkdown([{ id: 'e', source: a.id, target: 'gone' }], [a], [a.id])).toBe('');
	});
});

describe('anchors', () => {
	it('matches GitHub slugs and de-duplicates', () => {
		const used = new Map<string, number>();
		expect(anchor('5. World & levels', used)).toBe('5-world--levels');
		expect(anchor('Notes', used)).toBe('notes');
		expect(anchor('Notes', used)).toBe('notes-1');
	});
});
