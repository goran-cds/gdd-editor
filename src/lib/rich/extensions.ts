/** Tiptap extensions shared by every rich-text editor, renderer and test. */
import type { Extensions } from '@tiptap/core';
import Placeholder from '@tiptap/extension-placeholder';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import StarterKit from '@tiptap/starter-kit';

export function richExtensions(placeholder = 'Write something…'): Extensions {
	return [
		StarterKit.configure({
			heading: { levels: [1, 2, 3] },
			link: {
				openOnClick: false,
				autolink: true,
				defaultProtocol: 'https',
				HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' }
			},
			horizontalRule: false,
			// No clean Markdown equivalent.
			underline: false
		}),
		TaskList,
		TaskItem.configure({ nested: true }),
		Placeholder.configure({ placeholder })
	];
}

let cachedRenderExtensions: Extensions | null = null;

/** Extensions for static HTML rendering (no placeholder). */
export function renderExtensions(): Extensions {
	return (cachedRenderExtensions ??= richExtensions('').filter((e) => e.name !== 'placeholder'));
}
