/** Turn a display name into a URL/file-safe slug: lowercase a–z, 0–9 and single hyphens. */
export function slugify(name: string): string {
	const s = name
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60)
		.replace(/-+$/g, '');
	return s || 'untitled';
}

/** Return `base`, or `base-2`, `base-3`… — the first candidate not in `taken`. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
	const set = new Set(taken);
	if (!set.has(base)) return base;
	for (let i = 2; ; i++) {
		const candidate = `${base}-${i}`;
		if (!set.has(candidate)) return candidate;
	}
}
