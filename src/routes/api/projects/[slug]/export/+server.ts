import { json } from '@sveltejs/kit';
import { parseMode, writeExport } from '#lib/server/exportWriter.ts';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

/** Write the export to projects/<slug>/export/: { mode: 'single' | 'multi' }. */
export const POST: RequestHandler = ({ params, request }) =>
	api(async () => {
		const { mode } = await body(request);
		return json(await writeExport(storage, params.slug, parseMode(mode)));
	});
