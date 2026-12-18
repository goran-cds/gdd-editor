/** Full-text search across a project's boards (fields and cards). */
import { docToPlainText } from '../model/factory.ts';
import { fieldsFor } from '../model/sections.ts';
import type { Board, Card, FieldValue, Project } from '../model/types.ts';

export interface SearchHit {
	boardId: string;
	sectionId: string;
	/** Breadcrumb-ish location, e.g. "Characters › Hero". */
	where: string;
	/** What matched: a card type, or "field". */
	kind: Card['type'] | 'field' | 'board';
	cardId: string | null;
	fieldKey: string | null;
	/** Field label or card label. */
	label: string;
	snippet: string;
}

function fieldText(v: FieldValue): string {
	switch (v.type) {
		case 'text':
			return v.value;
		case 'longtext':
			return docToPlainText(v.doc);
		case 'tags':
			return v.values.join(', ');
		case 'list':
			return v.items.join('\n');
		case 'checklist':
			return v.items.map((i) => i.text).join('\n');
		case 'table':
			return [v.columns.join(' | '), ...v.rows.map((r) => r.join(' | '))].join('\n');
		case 'swatches':
			return v.colors.map((c) => `${c.hex} ${c.name ?? ''}`).join('\n');
	}
}

function cardText(c: Card, boardTitle: (id: string) => string): string {
	switch (c.type) {
		case 'note':
			return docToPlainText(c.data.doc);
		case 'heading':
			return c.data.text;
		case 'image':
			return [c.data.caption, c.data.alt].filter(Boolean).join('\n');
		case 'audio':
			return c.data.caption ?? '';
		case 'checklist':
			return [c.data.title, ...c.data.items.map((i) => i.text)].filter(Boolean).join('\n');
		case 'table':
			return [c.data.title, c.data.columns.join(' | '), ...c.data.rows.map((r) => r.join(' | '))]
				.filter(Boolean)
				.join('\n');
		case 'link':
			return [c.data.title, c.data.url, c.data.description].filter(Boolean).join('\n');
		case 'swatch':
			return [c.data.title, ...c.data.colors.map((x) => `${x.hex} ${x.name ?? ''}`)].join('\n');
		case 'column':
			return c.data.title;
		case 'board':
			return boardTitle(c.data.boardId) || c.data.title;
	}
}

/** ~120 characters around the first matching term, with ellipses. */
function snippet(text: string, terms: string[]): string {
	const flat = text.replace(/\s+/g, ' ').trim();
	const lower = flat.toLowerCase();
	const pos = Math.min(...terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0));
	const start = Math.max(0, pos - 40);
	const end = Math.min(flat.length, start + 120);
	return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

export function searchProject(
	project: Project,
	boards: Board[],
	query: string,
	limit = 50
): SearchHit[] {
	const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (!terms.length) return [];
	const byId = new Map(boards.map((b) => [b.id, b]));
	const sectionTitle = (id: string) => project.sections.find((s) => s.id === id)?.title;
	const boardTitle = (id: string) => sectionTitle(id) ?? byId.get(id)?.title ?? '';
	const where = (b: Board) => {
		const chain: string[] = [];
		let cur: Board | undefined = b;
		const seen = new Set<string>();
		while (cur && !seen.has(cur.id)) {
			seen.add(cur.id);
			chain.unshift(boardTitle(cur.id));
			cur = cur.parentBoardId ? byId.get(cur.parentBoardId) : undefined;
		}
		return chain.join(' › ');
	};
	const matches = (text: string) => {
		const t = text.toLowerCase();
		return terms.every((term) => t.includes(term));
	};

	// Visible sections first, in sidebar order; hidden ones last.
	const rank = (b: Board) => {
		const i = project.sections.findIndex((s) => s.id === b.sectionId);
		return (project.sections[i]?.hidden ? 1000 : 0) + (i < 0 ? 999 : i);
	};
	const hits: SearchHit[] = [];
	for (const b of [...boards].sort((x, y) => rank(x) - rank(y) || x.title.localeCompare(y.title))) {
		if (!project.sections.some((s) => s.id === b.sectionId)) continue;
		const base = { boardId: b.id, sectionId: b.sectionId, where: where(b) };
		if (b.parentBoardId && matches(b.title))
			hits.push({
				...base,
				kind: 'board',
				cardId: null,
				fieldKey: null,
				label: b.title,
				snippet: b.title
			});
		const section = project.sections.find((s) => s.id === b.sectionId);
		if (section && b.id === section.id) {
			for (const def of fieldsFor(section.kind)) {
				const v = b.fields[def.key];
				if (!v) continue;
				const text = fieldText(v);
				if (matches(`${def.label}\n${text}`) && matches(text))
					hits.push({
						...base,
						kind: 'field',
						cardId: null,
						fieldKey: def.key,
						label: def.label,
						snippet: snippet(text, terms)
					});
			}
		}
		for (const c of b.cards) {
			const text = cardText(c, boardTitle);
			if (text && matches(text))
				hits.push({
					...base,
					kind: c.type,
					cardId: c.id,
					fieldKey: null,
					label: c.type,
					snippet: snippet(text, terms)
				});
		}
		if (hits.length >= limit) break;
	}
	return hits.slice(0, limit);
}
