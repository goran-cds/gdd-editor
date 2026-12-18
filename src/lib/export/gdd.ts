/**
 * Game design document → Markdown. Pure and deterministic: the same project and boards always
 * produce byte-identical output (the date comes from the project, not the clock).
 *
 * Single file:  GDD.md (H1 title, TOC, "## 1. Overview" …)
 * Multi file:   README.md (title + TOC) and sections/NN-<slug>.md (each starting with "# Overview")
 */
import { isFieldEmpty } from '../model/factory.ts';
import { fieldsFor } from '../model/sections.ts';
import { slugify } from '../model/slug.ts';
import type { Board, Card, FieldDef, FieldValue, Project, Section } from '../model/types.ts';
import { escapeCell, escapeInline, escapeText, heading, linkDestination } from './escape.ts';
import { edgesToMarkdown } from './mermaid.ts';
import { columnExportOrder, exportOrder } from './ordering.ts';
import { richToMarkdown } from './tiptapToMarkdown.ts';

export type ExportMode = 'single' | 'multi';

export interface ExportFile {
	path: string;
	content: string;
}

export interface ExportResult {
	files: ExportFile[];
	/** Asset file names (inside assets/) referenced by the output. */
	assets: string[];
}

interface Ctx {
	boards: Map<string, Board>;
	/** Prefix for asset links, e.g. "assets/" or "../assets/". */
	assetPrefix: string;
	assets: Set<string>;
	/** Boards already rendered on this path (guards against cycles). */
	path: string[];
}

const join = (parts: (string | null | undefined)[]) =>
	parts.filter((p): p is string => !!p && p.trim() !== '').join('\n\n');

/* --------------------------------------------------------------- fields ---- */

const INLINE_FIELDS = new Set<FieldValue['type']>(['text', 'tags']);

function table(columns: string[], rows: string[][]): string {
	const cols = columns.length ? columns : [''];
	const head = `| ${cols.map((c) => escapeCell(c) || ' ').join(' | ')} |`;
	const sep = `| ${cols.map(() => '---').join(' | ')} |`;
	const body = rows
		.filter((r) => r.some((c) => c.trim()))
		.map((r) => `| ${cols.map((_, i) => escapeCell(r[i] ?? '')).join(' | ')} |`);
	return [head, sep, ...body].join('\n');
}

function checklist(items: { text: string; done: boolean }[]): string {
	return items
		.filter((i) => i.text.trim())
		.map((i) => `- [${i.done ? 'x' : ' '}] ${escapeInline(i.text.trim())}`)
		.join('\n');
}

function swatches(colors: { hex: string; name?: string }[]): string {
	return colors
		.map((c) => `- \`${c.hex}\`${c.name?.trim() ? ` — ${escapeInline(c.name.trim())}` : ''}`)
		.join('\n');
}

function fieldBody(def: FieldDef, v: FieldValue, depth: number): string {
	switch (v.type) {
		case 'text':
			return escapeText(v.value.trim());
		case 'tags':
			return v.values.map(escapeInline).join(', ');
		case 'longtext':
			return richToMarkdown(v.doc, { depth });
		case 'list': {
			const items = v.items.filter((i) => i.trim());
			const ordered = def.key === 'steps';
			return items
				.map((i, n) => `${ordered ? `${n + 1}.` : '-'} ${escapeInline(i.trim())}`)
				.join('\n');
		}
		case 'checklist':
			return checklist(v.items);
		case 'table':
			return table(v.columns, v.rows);
		case 'swatches':
			return swatches(v.colors);
	}
}

/** Brief fields: short ones as a bullet list, longer ones as subsections. */
function fieldsMarkdown(section: Section, board: Board, depth: number): string {
	const defs = fieldsFor(section.kind).filter((d) => {
		const v = board.fields[d.key];
		return v && v.type === d.type && !isFieldEmpty(v);
	});
	const short = defs.filter((d) => INLINE_FIELDS.has(d.type));
	const long = defs.filter((d) => !INLINE_FIELDS.has(d.type));
	const list = short
		.map((d) => `- **${escapeInline(d.label)}:** ${fieldBody(d, board.fields[d.key], depth + 1)}`)
		.join('\n');
	const blocks = long.map((d) =>
		join([heading(depth + 1, d.label), fieldBody(d, board.fields[d.key], depth + 1)])
	);
	return join([list, ...blocks]);
}

/* ---------------------------------------------------------------- cards ---- */

function assetLink(ctx: Ctx, src: string): string | null {
	const file = src.replace(/^assets\//, '');
	if (!/^[a-f0-9]{16}\.[a-z0-9]{2,5}$/.test(file)) return null;
	ctx.assets.add(file);
	return `${ctx.assetPrefix}${file}`;
}

function cardMarkdown(card: Card, board: Board, depth: number, ctx: Ctx): string {
	switch (card.type) {
		case 'note':
			return richToMarkdown(card.data.doc, { depth });
		case 'heading':
			return card.data.text.trim() ? heading(depth + card.data.level, card.data.text) : '';
		case 'image': {
			const href = assetLink(ctx, card.data.src);
			if (!href) return '';
			const alt = card.data.alt?.trim() || card.data.caption?.trim() || '';
			return join([
				`![${escapeInline(alt).replace(/\n/g, ' ')}](${linkDestination(href)})`,
				card.data.caption?.trim() ? `_${escapeInline(card.data.caption.trim())}_` : ''
			]);
		}
		case 'audio': {
			const href = assetLink(ctx, card.data.src);
			if (!href) return '';
			const label = card.data.caption?.trim() || 'Audio clip';
			return `🔊 [${escapeInline(label)}](${linkDestination(href)})`;
		}
		case 'checklist':
			return join([
				card.data.title?.trim() ? `**${escapeInline(card.data.title.trim())}**` : '',
				checklist(card.data.items)
			]);
		case 'table':
			return join([
				card.data.title?.trim() ? `**${escapeInline(card.data.title.trim())}**` : '',
				table(card.data.columns, card.data.rows)
			]);
		case 'link': {
			const url = card.data.url.trim();
			if (!url) return '';
			const title = card.data.title?.trim() || url;
			const desc = card.data.description?.trim();
			return `- [${escapeInline(title)}](${linkDestination(url)})${desc ? ` — ${escapeInline(desc)}` : ''}`;
		}
		case 'swatch':
			if (!card.data.colors.length) return '';
			return join([
				card.data.title?.trim() ? `**${escapeInline(card.data.title.trim())}**` : '',
				swatches(card.data.colors)
			]);
		case 'column': {
			const children = columnExportOrder(board.cards, card.id, board.outline);
			const body = children.map((c) => cardMarkdown(c, board, depth + 1, ctx));
			const title = card.data.title.trim() || 'Column';
			return join([heading(depth + 1, title), ...body]);
		}
		case 'board': {
			const sub = ctx.boards.get(card.data.boardId);
			if (!sub || ctx.path.includes(sub.id)) return '';
			const title = sub.title.trim() || card.data.title || 'Board';
			ctx.path.push(sub.id);
			const body = boardMarkdown(sub, depth + 1, ctx);
			ctx.path.pop();
			return join([heading(depth + 1, title), body]);
		}
	}
}

/** Content of a board (no heading): arrows diagram, then cards in export order. */
function boardMarkdown(board: Board, depth: number, ctx: Ctx, section?: Section): string {
	const order = exportOrder(board.cards, board.outline);
	const parts: string[] = [];
	if (section) parts.push(fieldsMarkdown(section, board, depth));
	const diagramOrder = [
		...order.flatMap((c) => [
			c.id,
			...board.cards.filter((x) => x.columnId === c.id).map((x) => x.id)
		])
	];
	// Arrows to or from excluded cards are left out too.
	const excluded = new Set(board.outline.excluded);
	const edges = board.edges.filter((e) => !excluded.has(e.source) && !excluded.has(e.target));
	parts.push(edgesToMarkdown(edges, board.cards, diagramOrder, (id) => ctx.boards.get(id)?.title));
	for (const card of order) parts.push(cardMarkdown(card, board, depth, ctx));
	return join(parts);
}

/* -------------------------------------------------------------- document ---- */

export interface ExportInput {
	project: Project;
	boards: Board[];
}

function sectionsOf(project: Project) {
	return project.sections.filter((s) => !s.hidden);
}

/** GitHub-style heading anchor. */
export function anchor(text: string, used: Map<string, number>): string {
	const base = text
		.toLowerCase()
		.trim()
		.replace(/[^\p{L}\p{N}\s_-]/gu, '')
		.replace(/\s/g, '-');
	const n = used.get(base) ?? 0;
	used.set(base, n + 1);
	return n ? `${base}-${n}` : base;
}

const EMPTY = '_Not written yet._';

function dateOf(project: Project) {
	return project.updatedAt.slice(0, 10);
}

/** Markdown for one section's content (fields, diagram, cards), headings starting below `depth`. */
export function sectionContent(
	section: Section,
	input: ExportInput,
	depth: number,
	assetPrefix: string
) {
	const boards = new Map(input.boards.map((b) => [b.id, b]));
	const ctx: Ctx = { boards, assetPrefix, assets: new Set(), path: [section.id] };
	const board = boards.get(section.id);
	const md = board ? boardMarkdown(board, depth, ctx, section) : '';
	return { markdown: md || EMPTY, assets: ctx.assets };
}

export function buildSingle(input: ExportInput): ExportResult {
	const { project } = input;
	const sections = sectionsOf(project);
	const assets = new Set<string>();
	const used = new Map<string, number>();
	const titles = sections.map((s, i) => `${i + 1}. ${s.title}`);
	const toc = titles.map(
		(t, i) => `${i + 1}. [${escapeInline(sections[i].title)}](#${anchor(t, used)})`
	);

	const body = sections.map((s, i) => {
		const { markdown, assets: a } = sectionContent(s, input, 2, 'assets/');
		a.forEach((x) => assets.add(x));
		return join([heading(2, titles[i]), markdown]);
	});

	const content = join([
		heading(1, `${project.name} — Game Design Document`),
		`_Last updated: ${dateOf(project)}_`,
		join([heading(2, 'Table of Contents'), toc.join('\n')]),
		...body
	]);
	return { files: [{ path: 'GDD.md', content: content + '\n' }], assets: [...assets].sort() };
}

export function sectionFileName(section: Section, index: number): string {
	return `${String(index + 1).padStart(2, '0')}-${slugify(section.title)}.md`;
}

export function buildMulti(input: ExportInput): ExportResult {
	const { project } = input;
	const sections = sectionsOf(project);
	const assets = new Set<string>();
	const files: ExportFile[] = [];

	sections.forEach((s, i) => {
		const { markdown, assets: a } = sectionContent(s, input, 1, '../assets/');
		a.forEach((x) => assets.add(x));
		files.push({
			path: `sections/${sectionFileName(s, i)}`,
			content: join([heading(1, s.title), markdown]) + '\n'
		});
	});

	const toc = sections.map(
		(s, i) => `${i + 1}. [${escapeInline(s.title)}](sections/${sectionFileName(s, i)})`
	);
	const readme = join([
		heading(1, `${project.name} — Game Design Document`),
		`_Last updated: ${dateOf(project)}_`,
		join([heading(2, 'Contents'), toc.join('\n')])
	]);
	files.unshift({ path: 'README.md', content: readme + '\n' });
	return { files, assets: [...assets].sort() };
}

export function buildExport(input: ExportInput, mode: ExportMode): ExportResult {
	return mode === 'single' ? buildSingle(input) : buildMulti(input);
}

/** Preview of one board (section root or sub-board) as it appears in the single-file export. */
export function boardPreview(input: ExportInput, boardId: string): string {
	const boards = new Map(input.boards.map((b) => [b.id, b]));
	const board = boards.get(boardId);
	if (!board) return '';
	const section = input.project.sections.find((s) => s.id === board.sectionId);
	const isRoot = board.id === board.sectionId;
	const title = isRoot ? (section?.title ?? board.title) : board.title;
	const ctx: Ctx = { boards, assetPrefix: 'assets/', assets: new Set(), path: [board.id] };
	const body = boardMarkdown(board, 2, ctx, isRoot ? section : undefined);
	return join([heading(2, title), body || EMPTY]) + '\n';
}
