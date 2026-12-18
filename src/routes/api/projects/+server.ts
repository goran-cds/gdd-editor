import { json } from '@sveltejs/kit';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => api(async () => json(await storage.listProjects()));

export const POST: RequestHandler = ({ request }) =>
	api(async () => {
		const { name } = await body(request);
		return json(await storage.createProject(name), { status: 201 });
	});
