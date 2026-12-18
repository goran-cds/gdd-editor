import { json } from '@sveltejs/kit';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

/** Board summaries (id, title, parent, card count) for navigation/breadcrumbs. */
export const GET: RequestHandler = ({ params }) =>
	api(async () => json(await storage.listBoardSummaries(params.slug)));

/** Create a sub-board: { parentBoardId, title }. */
export const POST: RequestHandler = ({ params, request }) =>
	api(async () => {
		const { parentBoardId, title } = await body(request);
		return json(await storage.createSubBoard(params.slug, parentBoardId, title), { status: 201 });
	});
