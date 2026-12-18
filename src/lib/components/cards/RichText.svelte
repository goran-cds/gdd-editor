<script lang="ts">
	import { Editor, generateHTML } from '@tiptap/core';
	import { onDestroy } from 'svelte';
	import {
		Bold,
		Code,
		Heading2,
		Italic,
		Link as LinkIcon,
		List,
		ListChecks,
		ListOrdered,
		Quote,
		Strikethrough
	} from '@lucide/svelte';
	import type { RichDoc } from '#lib/model/types.ts';
	import { renderExtensions, richExtensions } from '#lib/rich/extensions.ts';
	import { dialogs } from '#lib/stores/dialogs.svelte.ts';
	import { focusWhenVisible } from '#lib/util/focus.ts';

	interface Props {
		doc: RichDoc;
		editing: boolean;
		placeholder?: string;
		/** Show the formatting toolbar while editing. */
		toolbar?: boolean;
		/** Render the toolbar in the flow (panels) instead of floating above (cards). */
		inlineToolbar?: boolean;
		onchange: (doc: RichDoc) => void;
		ondone?: () => void;
	}

	let {
		doc,
		editing,
		placeholder,
		toolbar = true,
		inlineToolbar = false,
		onchange,
		ondone
	}: Props = $props();

	let el: HTMLDivElement | undefined = $state();
	let editor: Editor | null = $state(null);
	/** Bumped on every transaction so toolbar active states re-render. */
	let tick = $state(0);

	const html = $derived.by(() => {
		if (editing) return '';
		try {
			return generateHTML(doc, renderExtensions());
		} catch {
			return '';
		}
	});
	const isEmpty = $derived(!editing && html.replace(/<p><\/p>/g, '').trim() === '');

	$effect(() => {
		if (editing && el && !editor) {
			const ed = new Editor({
				element: el,
				extensions: richExtensions(placeholder),
				content: $state.snapshot<RichDoc>(doc),
				editorProps: { attributes: { class: 'prose' } },
				onUpdate: ({ editor: e }) => onchange(e.getJSON() as RichDoc),
				onTransaction: () => tick++,
				onBlur: ({ event }) => {
					if (askingLink) return;
					// Keep editing when focus moves to our own toolbar.
					const next = event.relatedTarget as Node | null;
					if (next && el?.parentElement?.contains(next)) return;
					ondone?.();
				}
			});
			editor = ed;
			focusWhenVisible(el, () => ed.commands.focus('end'));
		}
		if (!editing && editor) {
			editor.destroy();
			editor = null;
		}
	});

	onDestroy(() => editor?.destroy());

	function active(name: string, attrs?: Record<string, unknown>) {
		void tick;
		return editor?.isActive(name, attrs) ?? false;
	}

	/** True while our own link dialog is open, so the editor losing focus doesn't end editing. */
	let askingLink = false;

	async function setLink() {
		if (!editor) return;
		const ed = editor;
		const prev = ed.getAttributes('link').href as string | undefined;
		askingLink = true;
		const url = await dialogs.prompt('Link', {
			value: prev ?? 'https://',
			message: 'Leave empty to remove the link.',
			confirmLabel: 'Apply'
		});
		askingLink = false;
		if (ed.isDestroyed) return;
		const chain = ed.chain().focus().extendMarkRange('link');
		if (url === null) {
			chain.run();
			return;
		}
		if (url.trim() === '' || url.trim() === 'https://') chain.unsetLink().run();
		else chain.setLink({ href: url.trim() }).run();
	}

	const tools = [
		{
			icon: Bold,
			title: 'Bold (Ctrl+B)',
			is: 'bold',
			run: (e: Editor) => e.chain().focus().toggleBold().run()
		},
		{
			icon: Italic,
			title: 'Italic (Ctrl+I)',
			is: 'italic',
			run: (e: Editor) => e.chain().focus().toggleItalic().run()
		},
		{
			icon: Strikethrough,
			title: 'Strikethrough',
			is: 'strike',
			run: (e: Editor) => e.chain().focus().toggleStrike().run()
		},
		{
			icon: Heading2,
			title: 'Heading',
			is: 'heading',
			run: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run()
		},
		{
			icon: List,
			title: 'Bullet list',
			is: 'bulletList',
			run: (e: Editor) => e.chain().focus().toggleBulletList().run()
		},
		{
			icon: ListOrdered,
			title: 'Numbered list',
			is: 'orderedList',
			run: (e: Editor) => e.chain().focus().toggleOrderedList().run()
		},
		{
			icon: ListChecks,
			title: 'Checklist',
			is: 'taskList',
			run: (e: Editor) => e.chain().focus().toggleTaskList().run()
		},
		{
			icon: Quote,
			title: 'Quote',
			is: 'blockquote',
			run: (e: Editor) => e.chain().focus().toggleBlockquote().run()
		},
		{
			icon: Code,
			title: 'Code',
			is: 'code',
			run: (e: Editor) => e.chain().focus().toggleCode().run()
		}
	];
</script>

<div class="rich-wrap">
	{#if editing && toolbar && editor}
		<div class="toolbar nodrag" class:inline={inlineToolbar} role="toolbar" aria-label="Formatting">
			{#each tools as t (t.title)}
				<button
					type="button"
					title={t.title}
					class:on={active(t.is)}
					onmousedown={(e) => e.preventDefault()}
					onclick={() => editor && t.run(editor)}
				>
					<t.icon size={14} />
				</button>
			{/each}
			<button
				type="button"
				title="Link"
				class:on={active('link')}
				onmousedown={(e) => e.preventDefault()}
				onclick={setLink}
			>
				<LinkIcon size={14} />
			</button>
		</div>
	{/if}
	{#if editing}
		<div class="rich editing nodrag nowheel nopan" bind:this={el}></div>
	{:else if isEmpty}
		<div class="rich empty">{placeholder ?? ''}</div>
	{:else}
		<!-- Generated by Tiptap from our own stored document (text is escaped by ProseMirror). -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<div class="rich prose">{@html html}</div>
	{/if}
</div>

<style>
	.rich-wrap {
		position: relative;
	}
	.toolbar {
		position: absolute;
		bottom: calc(100% + 10px);
		left: -8px;
		z-index: 10;
		display: flex;
		gap: 2px;
		padding: 3px;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-md);
		white-space: nowrap;
	}
	.toolbar.inline {
		position: static;
		margin-bottom: 6px;
		box-shadow: none;
		flex-wrap: wrap;
		width: fit-content;
	}
	.toolbar button {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
	}
	.toolbar button:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.toolbar button.on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.rich {
		min-height: 1.5em;
		word-wrap: break-word;
	}
	.rich.editing {
		cursor: text;
	}
	.rich.empty {
		color: var(--text-faint);
	}
	.rich :global(.ProseMirror) {
		outline: none;
	}
	.rich :global(p.is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		color: var(--text-faint);
		pointer-events: none;
	}
</style>
