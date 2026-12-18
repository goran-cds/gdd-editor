/** Arrows between cards → Mermaid flowcharts (one per connected group) + a plain-text list. */
import { docToPlainText } from '../model/factory.ts';
import type { Card, Edge } from '../model/types.ts';
import { escapeInline } from './escape.ts';

const MAX_LABEL = 40;

/** Short human label for a card, used in diagrams and outlines. */
export function cardLabel(card: Card, boardTitle?: (id: string) => string | undefined): string {
	let text = '';
	switch (card.type) {
		case 'note':
			text =
				docToPlainText(card.data.doc)
					.split('\n')
					.find((l) => l.trim()) ?? '';
			break;
		case 'heading':
			text = card.data.text;
			break;
		case 'image':
			text = card.data.caption || card.data.alt || 'Image';
			break;
		case 'audio':
			text = card.data.caption || 'Audio';
			break;
		case 'checklist':
			text = card.data.title || card.data.items.find((i) => i.text.trim())?.text || 'Checklist';
			break;
		case 'table':
			text = card.data.title || 'Table';
			break;
		case 'link':
			text = card.data.title || card.data.url || 'Link';
			break;
		case 'swatch':
			text = card.data.title || 'Colours';
			break;
		case 'column':
			text = card.data.title || 'Column';
			break;
		case 'board':
			text = boardTitle?.(card.data.boardId) ?? card.data.title ?? 'Board';
			break;
	}
	text = text.replace(/\s+/g, ' ').trim() || card.type;
	return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1).trimEnd()}…` : text;
}

/** Mermaid-safe quoted label. */
function quote(label: string): string {
	return `"${label.replace(/"/g, '#quot;').replace(/[<>]/g, (c) => (c === '<' ? '#lt;' : '#gt;'))}"`;
}

/** Group edges into connected components, ordered by the first card's position in `order`. */
function components(edges: Edge[], order: string[]): Edge[][] {
	const parent = new Map<string, string>();
	const find = (x: string): string => {
		while (parent.get(x) !== x) x = parent.get(x)!;
		return x;
	};
	for (const e of edges) {
		for (const id of [e.source, e.target]) if (!parent.has(id)) parent.set(id, id);
		parent.set(find(e.source), find(e.target));
	}
	const groups = new Map<string, Edge[]>();
	for (const e of edges) {
		const root = find(e.source);
		if (!groups.has(root)) groups.set(root, []);
		groups.get(root)!.push(e);
	}
	const rank = (id: string) => {
		const i = order.indexOf(id);
		return i < 0 ? Number.MAX_SAFE_INTEGER : i;
	};
	return [...groups.values()]
		.map((g) =>
			g.sort((a, b) => rank(a.source) - rank(b.source) || rank(a.target) - rank(b.target))
		)
		.sort(
			(a, b) =>
				Math.min(...a.map((e) => rank(e.source))) - Math.min(...b.map((e) => rank(e.source)))
		);
}

/**
 * Markdown for the arrows on a board, or '' when there are none.
 * `order` is the export order of card ids (diagram nodes are numbered in that order).
 */
export function edgesToMarkdown(
	edges: Edge[],
	cards: Card[],
	order: string[],
	boardTitle?: (id: string) => string | undefined
): string {
	const byId = new Map(cards.map((c) => [c.id, c]));
	const valid = edges.filter((e) => byId.has(e.source) && byId.has(e.target));
	if (!valid.length) return '';

	const out: string[] = [];
	for (const group of components(valid, order)) {
		const ids: string[] = [];
		for (const e of group)
			for (const id of [e.source, e.target]) if (!ids.includes(id)) ids.push(id);
		const key = new Map(ids.map((id, i) => [id, `n${i + 1}`]));
		const lines = ['```mermaid', 'flowchart LR'];
		for (const id of ids)
			lines.push(`    ${key.get(id)}[${quote(cardLabel(byId.get(id)!, boardTitle))}]`);
		for (const e of group) {
			const label = e.label?.trim();
			lines.push(
				`    ${key.get(e.source)} -->${label ? `|${quote(label)}|` : ''} ${key.get(e.target)}`
			);
		}
		lines.push('```');
		out.push(lines.join('\n'));
	}

	const list = components(valid, order)
		.flat()
		.map((e) => {
			const from = cardLabel(byId.get(e.source)!, boardTitle);
			const to = cardLabel(byId.get(e.target)!, boardTitle);
			const label = e.label?.trim() ? ` (${escapeInline(e.label.trim())})` : '';
			return `- ${escapeInline(from)} → ${escapeInline(to)}${label}`;
		});
	out.push(list.join('\n'));
	return out.join('\n\n');
}
