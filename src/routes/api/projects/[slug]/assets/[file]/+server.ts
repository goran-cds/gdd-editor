import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) =>
	api(async () => {
		const { bytes, mime } = await storage.readAsset(params.slug, params.file);
		return new Response(new Uint8Array(bytes), {
			headers: {
				'content-type': mime,
				// Names are content hashes, so the bytes behind a URL never change.
				'cache-control': 'public, max-age=31536000, immutable',
				// SVGs opened directly must not run scripts in the app's origin.
				'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
				'x-content-type-options': 'nosniff'
			}
		});
	});
