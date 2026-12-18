import { json } from '@sveltejs/kit';
import { body, api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) =>
	api(async () => json(await storage.getBoard(params.slug, params.boardId)));

/** Save board content: { baseRevision, board: { title, fields, cards, edges, outline, viewport } }. */
export const PUT: RequestHandler = ({ params, request }) =>
	api(async () => {
		const { baseRevision, board } = await body(request);
		return json(await storage.saveBoard(params.slug, params.boardId, board, baseRevision));
	});

export const DELETE: RequestHandler = ({ params }) =>
	api(async () => json({ deleted: await storage.deleteBoard(params.slug, params.boardId) }));
