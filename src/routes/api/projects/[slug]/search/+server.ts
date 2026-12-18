import { json } from '@sveltejs/kit';
import { api } from '#lib/server/http.ts';
import { storage } from '#lib/server/instance.ts';
import { searchProject } from '#lib/server/search.ts';
import type { RequestHandler } from './$types';

/** ?q=terms → matching fields and cards across all boards. */
export const GET: RequestHandler = ({ params, url }) =>
	api(async () => {
		const q = (url.searchParams.get('q') ?? '').slice(0, 200);
		const [project, boards] = await Promise.all([
			storage.getProject(params.slug),
			storage.listBoards(params.slug)
		]);
		return json(searchProject(project, boards, q));
	});
