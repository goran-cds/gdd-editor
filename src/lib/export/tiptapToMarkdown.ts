/**
 * Tiptap / ProseMirror JSON → GitHub-flavoured Markdown, for the node and mark types our editor
 * produces (StarterKit minus underline/hr, plus task lists).
 */
import type { RichMark, RichNode } from '../model/types.ts';
import { escapeInline, escapeLineStart, heading, linkDestination } from './escape.ts';

export interface RichOptions {
	/** Depth of the surrounding heading; a note's H1 becomes depth + 1. */
	depth: number;
}

/* ------------------------------------------------------------------ inline ---- */

const MARK_ORDER = ['link', 'bold', 'italic', 'strike', 'code'];

const hrefOf = (m: RichMark) => (typeof m.attrs?.href === 'string' ? m.attrs.href : '');

function markKey(marks: RichMark[] | undefined): string {
	return (marks ?? [])
		.map((m) => (m.type === 'link' ? `link:${hrefOf(m)}` : m.type))
		.sort()
		.join('|');
}

function wrap(text: string, marks: RichMark[]): string {
	if (!text) return '';
	const sorted = [...marks].sort((a, b) => MARK_ORDER.indexOf(b.type) - MARK_ORDER.indexOf(a.type));
	const code = sorted.some((m) => m.type === 'code');
	// Emphasis markers can't sit next to spaces, so keep surrounding whitespace outside them.
	const lead = text.match(/^\s*/)![0];
	const trail = text.slice(lead.length).match(/\s*$/)![0];
	let core = text.slice(lead.length, text.length - trail.length);
	if (!core) return text;
	if (code) {
		const ticks = core.includes('`') ? '``' : '`';
		core = `${ticks}${ticks === '``' ? ' ' : ''}${core}${ticks === '``' ? ' ' : ''}${ticks}`;
	} else {
		core = escapeInline(core);
	}
	for (const m of sorted) {
		if (m.type === 'bold') core = `**${core}**`;
		else if (m.type === 'italic') core = `_${core}_`;
		else if (m.type === 'strike') core = `~~${core}~~`;
		else if (m.type === 'link') {
			const href = hrefOf(m);
			core = href ? `[${core}](${linkDestination(href)})` : core;
		}
	}
	return lead + core + trail;
}

/** Inline content of a block: merges adjacent text runs with identical marks first. */
function inline(nodes: RichNode[] | undefined): string {
	const runs: { text: string; marks: RichMark[] }[] = [];
	let out = '';
	const flush = () => {
		for (const r of runs) out += wrap(r.text, r.marks);
		runs.length = 0;
	};
	for (const n of nodes ?? []) {
		if (n.type === 'text') {
			const last = runs[runs.length - 1];
			if (last && markKey(last.marks) === markKey(n.marks)) last.text += n.text ?? '';
			else runs.push({ text: n.text ?? '', marks: n.marks ?? [] });
		} else if (n.type === 'hardBreak') {
			flush();
			out += '\\\n';
		} else {
			flush();
			out += inline(n.content);
		}
	}
	flush();
	return out;
}

/* ------------------------------------------------------------------- block ---- */

function indent(text: string, prefix: string): string {
	return text
		.split('\n')
		.map((l) => (l ? prefix + l : l))
		.join('\n');
}

function listItem(item: RichNode, marker: string, opts: RichOptions): string {
	const pad = ' '.repeat(marker.length + 1);
	const blocks = (item.content ?? []).map((b, i) => {
		const md = block(b, opts);
		return i === 0 ? md : indent(md, pad);
	});
	// Tight list: the first paragraph and nested lists are joined without blank lines.
	const body = blocks.join('\n');
	return `${marker} ${body}`;
}

function block(node: RichNode, opts: RichOptions): string {
	switch (node.type) {
		case 'paragraph': {
			const text = inline(node.content);
			return text
				.split('\n')
				.map((l, i) => (i === 0 || !l.startsWith(' ') ? escapeLineStart(l) : l))
				.join('\n');
		}
		case 'heading': {
			const level = Number(node.attrs?.level ?? 1);
			const text = (node.content ?? []).map((n) => n.text ?? '').join('');
			return heading(opts.depth + level, text);
		}
		case 'bulletList':
			return (node.content ?? []).map((li) => listItem(li, '-', opts)).join('\n');
		case 'orderedList': {
			const start = Number(node.attrs?.start ?? 1);
			return (node.content ?? []).map((li, i) => listItem(li, `${start + i}.`, opts)).join('\n');
		}
		case 'taskList':
			return (node.content ?? [])
				.map((li) => listItem(li, li.attrs?.checked ? '- [x]' : '- [ ]', opts))
				.join('\n');
		case 'blockquote':
			return indent(blocks(node.content, opts), '> ').replace(/^$/gm, '>');
		case 'codeBlock': {
			const code = (node.content ?? []).map((n) => n.text ?? '').join('');
			const fence = code.includes('```') ? '````' : '```';
			const lang = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
			return `${fence}${lang}\n${code}\n${fence}`;
		}
		case 'horizontalRule':
			return '---';
		default:
			return node.content ? blocks(node.content, opts) : inline([node]);
	}
}

function blocks(nodes: RichNode[] | undefined, opts: RichOptions): string {
	return (nodes ?? [])
		.map((n) => block(n, opts))
		.filter((md) => md.trim() !== '')
		.join('\n\n');
}

/** Convert a Tiptap document to Markdown (no trailing newline). */
export function richToMarkdown(doc: RichNode | undefined, opts: RichOptions): string {
	return doc ? blocks(doc.content, opts).trim() : '';
}
