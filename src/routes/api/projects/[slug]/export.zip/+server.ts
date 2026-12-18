import { parseMode, zipExport } from '#lib/server/exportWriter.ts';
import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

/** Download the export as a zip: ?mode=single|multi */
export const GET: RequestHandler = ({ params, url }) =>
	api(async () => {
		const { name, bytes } = await zipExport(
			storage,
			params.slug,
			parseMode(url.searchParams.get('mode'))
		);
		return new Response(new Uint8Array(bytes), {
			headers: {
				'content-type': 'application/zip',
				'content-disposition': `attachment; filename="${name}"`
			}
		});
	});
