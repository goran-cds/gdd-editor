/** Markdown escaping helpers. Output aims to be clean: escape only what would change meaning. */

/** Escape inline text so it renders literally (emphasis, links, code, html). */
export function escapeInline(text: string): string {
	return text.replace(/([\\`*_[\]<>])/g, '\\$1').replace(/~~/g, '\\~\\~');
}

/** Escape characters that would start a block construct at the beginning of a line. */
export function escapeLineStart(line: string): string {
	return line
		.replace(/^(\s*)([#>+-])(?=\s|$)/, '$1\\$2')
		.replace(/^(\s*)(\d+)([.)])(?=\s|$)/, '$1$2\\$3')
		.replace(/^(\s*)(=+|-{3,}|\*{3,})\s*$/, '$1\\$2');
}

/** Plain text → safe Markdown paragraph(s). */
export function escapeText(text: string): string {
	return text
		.split('\n')
		.map((line) => escapeLineStart(escapeInline(line)))
		.join('\n');
}

/** Text inside a GFM table cell: one line, pipes escaped. */
export function escapeCell(text: string): string {
	return escapeInline(text.trim()).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

/** Single-line heading text. */
export function escapeHeading(text: string): string {
	return escapeInline(text.replace(/\s+/g, ' ').trim());
}

/** Link destination: wrap in <> when it has spaces or parentheses. */
export function linkDestination(url: string): string {
	const u = url.trim();
	return /[\s()<>]/.test(u) ? `<${u.replace(/[<>]/g, encodeURIComponent)}>` : u;
}

export function heading(depth: number, text: string): string {
	if (depth > 6) return `**${escapeHeading(text)}**`;
	return `${'#'.repeat(Math.max(1, depth))} ${escapeHeading(text)}`;
}
