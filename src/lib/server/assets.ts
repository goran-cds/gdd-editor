/** Asset (image/audio) type rules shared by upload and serving. */

export const ASSET_TYPES: Record<string, { mime: string; kind: 'image' | 'audio' }> = {
	png: { mime: 'image/png', kind: 'image' },
	jpg: { mime: 'image/jpeg', kind: 'image' },
	jpeg: { mime: 'image/jpeg', kind: 'image' },
	webp: { mime: 'image/webp', kind: 'image' },
	gif: { mime: 'image/gif', kind: 'image' },
	avif: { mime: 'image/avif', kind: 'image' },
	svg: { mime: 'image/svg+xml', kind: 'image' },
	mp3: { mime: 'audio/mpeg', kind: 'audio' },
	ogg: { mime: 'audio/ogg', kind: 'audio' },
	oga: { mime: 'audio/ogg', kind: 'audio' },
	wav: { mime: 'audio/wav', kind: 'audio' },
	flac: { mime: 'audio/flac', kind: 'audio' },
	m4a: { mime: 'audio/mp4', kind: 'audio' }
};

const MIME_TO_EXT: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/avif': 'avif',
	'image/svg+xml': 'svg',
	'audio/mpeg': 'mp3',
	'audio/mp3': 'mp3',
	'audio/ogg': 'ogg',
	'audio/wav': 'wav',
	'audio/x-wav': 'wav',
	'audio/wave': 'wav',
	'audio/flac': 'flac',
	'audio/x-flac': 'flac',
	'audio/mp4': 'm4a',
	'audio/x-m4a': 'm4a'
};

export const MAX_ASSET_BYTES = 25 * 1024 * 1024;

/** Stored asset file names: 16 hex chars of the content hash + an allowlisted extension. */
export const ASSET_FILE = /^[a-f0-9]{16}\.([a-z0-9]{2,5})$/;

/** Pick a safe extension from the file name, falling back to the MIME type. Null if not allowed. */
export function assetExtension(fileName: string, mime: string): string | null {
	const fromName = fileName.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1];
	if (fromName && ASSET_TYPES[fromName]) return fromName === 'jpeg' ? 'jpg' : fromName;
	return MIME_TO_EXT[mime.toLowerCase()] ?? null;
}

export function assetMime(file: string): string {
	const ext = file.match(ASSET_FILE)?.[1];
	return (ext && ASSET_TYPES[ext]?.mime) || 'application/octet-stream';
}
