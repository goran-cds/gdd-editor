import { json } from '@sveltejs/kit';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

/** Board summaries (id, title, parent, card count); ?full=1 returns complete boards (export preview). */
export const GET: RequestHandler = ({ params, url }) =>
	api(async () =>
		json(
			url.searchParams.get('full')
				? await storage.listBoards(params.slug)
				: await storage.listBoardSummaries(params.slug)
		)
	);

/** Create a sub-board: { parentBoardId, title }. */
export const POST: RequestHandler = ({ params, request }) =>
	api(async () => {
		const { parentBoardId, title } = await body(request);
		return json(await storage.createSubBoard(params.slug, parentBoardId, title), { status: 201 });
	});
