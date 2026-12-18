/** Creating cards from the rail, context menu, shortcuts and file drops. */
import { api } from '#lib/api.ts';
import { CARD_SIZES } from '#lib/model/factory.ts';
import type { CardType } from '#lib/model/types.ts';
import { boardStore } from '#lib/stores/board.svelte.ts';
import { projectStore } from '#lib/stores/project.svelte.ts';
import { toasts } from '#lib/stores/toasts.svelte.ts';

/** Types that open straight into editing when created. */
const EDIT_ON_CREATE: CardType[] = [
	'note',
	'heading',
	'link',
	'checklist',
	'table',
	'swatch',
	'column'
];

/**
 * Add a card of `type` with its top-left at (x, y) in flow coordinates.
 * Board cards also create their sub-board; image/audio cards open a file picker.
 */
export async function createCardAt(type: CardType, x: number, y: number) {
	try {
		if (type === 'board') {
			const sub = await api.createSubBoard(boardStore.slug, boardStore.id, 'New board');
			await projectStore.refreshBoards();
			boardStore.addCard('board', x, y, { boardId: sub.id, title: sub.title });
			return;
		}
		if (type === 'image' || type === 'audio') {
			const files = await pickFiles(type === 'image' ? 'image/*' : 'audio/*', true);
			if (files.length) await addFiles(files, { x, y });
			return;
		}
		boardStore.addCard(type, x, y, undefined, { edit: EDIT_ON_CREATE.includes(type) });
	} catch (err) {
		toasts.error(err);
	}
}

/** Centre a new card of `type` on a flow point. */
export function createCardCentered(type: CardType, cx: number, cy: number) {
	const { w, h } = CARD_SIZES[type];
	return createCardAt(type, cx - w / 2, cy - h / 2);
}

export function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
	return new Promise((resolve) => {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = accept;
		input.multiple = multiple;
		input.onchange = () => resolve([...(input.files ?? [])]);
		input.oncancel = () => resolve([]);
		input.click();
	});
}

/** Upload image/audio files and add a card for each, cascading from `at`. */
export async function addFiles(files: File[], at: { x: number; y: number }) {
	let offset = 0;
	for (const file of files) {
		if (
			!/^(image|audio)\//.test(file.type) &&
			!/\.(png|jpe?g|gif|webp|avif|svg|mp3|ogg|oga|wav|flac|m4a)$/i.test(file.name)
		) {
			toasts.show(`Skipped ${file.name}: only images and audio can be added`, 'error');
			continue;
		}
		try {
			const { src, kind } = await api.uploadAsset(boardStore.slug, file, file.name || 'pasted');
			const caption =
				file.name && file.name !== 'image.png' ? file.name.replace(/\.[^.]+$/, '') : '';
			if (kind === 'image') {
				const size = await imageSize(file);
				const w = Math.min(360, size.w || 280);
				const h = size.w ? Math.round((w * size.h) / size.w) : 220;
				boardStore.addCard(
					'image',
					at.x + offset,
					at.y + offset,
					{ src, caption: '', alt: caption },
					{ size: { w, h } }
				);
			} else {
				boardStore.addCard('audio', at.x + offset, at.y + offset, { src, caption });
			}
			offset += 28;
		} catch (err) {
			toasts.error(err);
		}
	}
}

function imageSize(file: File): Promise<{ w: number; h: number }> {
	return new Promise((resolve) => {
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			resolve({ w: img.naturalWidth, h: img.naturalHeight });
			URL.revokeObjectURL(url);
		};
		img.onerror = () => {
			resolve({ w: 0, h: 0 });
			URL.revokeObjectURL(url);
		};
		img.src = url;
	});
}
