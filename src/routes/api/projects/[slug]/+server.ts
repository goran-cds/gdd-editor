import { json } from '@sveltejs/kit';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) =>
	api(async () => json(await storage.getProject(params.slug)));

export const PATCH: RequestHandler = ({ params, request }) =>
	api(async () => json(await storage.updateProject(params.slug, await body(request))));

export const DELETE: RequestHandler = ({ params }) =>
	api(async () => {
		await storage.deleteProject(params.slug);
		return new Response(null, { status: 204 });
	});
