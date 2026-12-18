import { json } from '@sveltejs/kit';
import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ params, request }) =>
	api(async () => {
		const data = (await request.json().catch(() => ({}))) as { name?: unknown };
		return json(await storage.duplicateProject(params.slug, data?.name), { status: 201 });
	});
