import { json } from '@sveltejs/kit';
import { HttpError } from '#lib/server/errors.ts';
import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) =>
	api(async () => json(await storage.listAssets(params.slug)));

/** Multipart upload with a single `file` field → { src: "assets/<hash>.<ext>", kind }. */
export const POST: RequestHandler = ({ params, request }) =>
	api(async () => {
		const form = await request.formData().catch(() => null);
		const file = form?.get('file');
		if (!(file instanceof File)) throw new HttpError(400, 'Expected a "file" form field');
		const bytes = new Uint8Array(await file.arrayBuffer());
		return json(await storage.saveAsset(params.slug, bytes, file.name, file.type), {
			status: 201
		});
	});
