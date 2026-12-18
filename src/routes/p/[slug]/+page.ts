import { redirect } from '@sveltejs/kit';
import { projectStore } from '#lib/stores/project.svelte.ts';
import type { PageLoad } from './$types';

/** /p/<slug> → first visible section board. */
export const load: PageLoad = async ({ params, parent }) => {
	await parent();
	const first = projectStore.visibleSections[0] ?? projectStore.project?.sections[0];
	if (first) redirect(307, `/p/${params.slug}/b/${first.id}`);
	return {};
};
