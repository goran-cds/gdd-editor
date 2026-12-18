import { error } from '@sveltejs/kit';
import { api, ApiError } from '#lib/api.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
	await parent();
	try {
		return { slug: params.slug, board: await api.getBoard(params.slug, params.boardId) };
	} catch (err) {
		if (err instanceof ApiError) error(err.status || 500, err.message);
		throw err;
	}
};
