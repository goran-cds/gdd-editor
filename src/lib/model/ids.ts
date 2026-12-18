const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Random lowercase id like `c_k3m9x2p0qa`. Safe for file names and URLs. */
export function randomId(prefix: string, length = 10): string {
	const bytes = crypto.getRandomValues(new Uint8Array(length));
	let out = '';
	for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
	return `${prefix}_${out}`;
}

export const newProjectId = () => randomId('p');
export const newBoardId = () => randomId('b');
export const newSectionId = () => randomId('s');
export const newCardId = () => randomId('c');
export const newEdgeId = () => randomId('e');
export const newItemId = () => randomId('i', 8);

/** Ids and slugs that may become file or folder names. */
export const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,79}$/;

export function isSafeId(value: unknown): value is string {
	return typeof value === 'string' && SAFE_ID.test(value);
}
