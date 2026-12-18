import { json } from '@sveltejs/kit';
import { HttpError } from '#lib/server/errors.ts';
import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import { MAX_ASSET_BYTES } from '#lib/server/assets.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) =>
	api(async () => json(await storage.listAssets(params.slug)));

/**
 * Upload a file → { src: "assets/<hash>.<ext>", kind }.
 *
 * The app sends the raw bytes with the file's own Content-Type (e.g. image/png) and the name in
 * `?name=`. That is not a "form" content type, so browsers won't let other websites send it without
 * a CORS preflight (which we never allow). Multipart with a `file` field is accepted too (curl).
 */
export const POST: RequestHandler = ({ params, request, url }) =>
	api(async () => {
		const type = request.headers.get('content-type') ?? '';
		let bytes: Uint8Array;
		let name: string;
		let mime: string;
		if (type.startsWith('multipart/form-data')) {
			const form = await request.formData().catch(() => null);
			const file = form?.get('file');
			if (!(file instanceof File)) throw new HttpError(400, 'Expected a "file" form field');
			bytes = new Uint8Array(await file.arrayBuffer());
			name = file.name;
			mime = file.type;
		} else {
			const length = Number(request.headers.get('content-length') ?? 0);
			if (length > MAX_ASSET_BYTES) throw new HttpError(400, 'File is larger than 25 MB');
			bytes = new Uint8Array(await request.arrayBuffer());
			name = url.searchParams.get('name') ?? 'file';
			mime = type.split(';')[0].trim();
		}
		return json(await storage.saveAsset(params.slug, bytes, name, mime), { status: 201 });
	});
