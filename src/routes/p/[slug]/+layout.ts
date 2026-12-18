import { error } from '@sveltejs/kit';
import { ApiError } from '#lib/api.ts';
import { projectStore } from '#lib/stores/project.svelte.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ params }) => {
	try {
		await projectStore.load(params.slug);
	} catch (err) {
		if (err instanceof ApiError) error(err.status || 500, err.message);
		throw err;
	}
	return {};
};
