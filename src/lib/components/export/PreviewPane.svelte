<script lang="ts">
	import DOMPurify from 'dompurify';
	import { marked } from 'marked';
	import { Check, Copy } from '@lucide/svelte';
	import { api, assetUrl } from '#lib/api.ts';
	import { boardPreview, buildSingle } from '#lib/export/gdd.ts';
	import type { Board, BoardContent } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { theme } from '#lib/stores/theme.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let scope = $state<'board' | 'all'>('board');
	let view = $state<'rendered' | 'markdown'>('rendered');
	let saved = $state<Board[] | null>(null);
	let markdown = $state('');
	let copied = $state(false);
	let rendered: HTMLDivElement | undefined = $state();

	// Saved boards from disk; the open board is replaced by its live (possibly unsaved) state.
	$effect(() => {
		void projectStore.boards.length; // refetch when sub-boards are added/removed
		api
			.listFullBoards(boardStore.slug)
			.then((b) => (saved = b))
			.catch((e: unknown) => toasts.error(e));
	});

	$effect(() => {
		const live: BoardContent = $state.snapshot(boardStore.doc);
		const project = projectStore.project ? $state.snapshot(projectStore.project) : null;
		const boards = saved;
		const id = boardStore.id;
		const mode = scope;
		if (!boards || !project) return;
		const t = setTimeout(() => {
			const all = boards.map((b) => (b.id === id ? { ...b, ...live } : b));
			markdown =
				mode === 'board'
					? boardPreview({ project, boards: all }, id)
					: buildSingle({ project, boards: all }).files[0].content;
		}, 250);
		return () => clearTimeout(t);
	});

	const html = $derived(
		DOMPurify.sanitize(marked.parse(markdown, { async: false, gfm: true }), {
			ADD_ATTR: ['target']
		})
	);

	// Point asset links at the API, then render Mermaid blocks (library loaded on demand).
	$effect(() => {
		void html;
		const el = rendered;
		const dark = theme.resolved === 'dark';
		if (!el) return;
		for (const img of el.querySelectorAll<HTMLImageElement>('img[src^="assets/"]'))
			img.src = assetUrl(boardStore.slug, img.getAttribute('src')!);
		for (const a of el.querySelectorAll<HTMLAnchorElement>('a[href^="assets/"]')) {
			a.href = assetUrl(boardStore.slug, a.getAttribute('href')!);
			a.target = '_blank';
		}
		const blocks = [...el.querySelectorAll<HTMLElement>('pre > code.language-mermaid')];
		if (!blocks.length) return;
		let cancelled = false;
		void import('mermaid').then(async ({ default: mermaid }) => {
			mermaid.initialize({
				startOnLoad: false,
				securityLevel: 'strict',
				theme: dark ? 'dark' : 'neutral'
			});
			for (const [i, code] of blocks.entries()) {
				if (cancelled) return;
				try {
					const { svg } = await mermaid.render(`mmd-${Date.now()}-${i}`, code.textContent ?? '');
					const div = document.createElement('div');
					div.className = 'mermaid-diagram';
					div.innerHTML = svg;
					code.parentElement?.replaceWith(div);
				} catch {
					// leave the code block visible if it can't be rendered
				}
			}
		});
		return () => (cancelled = true);
	});

	async function copy() {
		await navigator.clipboard.writeText(markdown);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="preview">
	<div class="bar">
		<div class="seg" role="group" aria-label="Scope">
			<button type="button" class:on={scope === 'board'} onclick={() => (scope = 'board')}>
				This board
			</button>
			<button type="button" class:on={scope === 'all'} onclick={() => (scope = 'all')}>
				Whole GDD
			</button>
		</div>
		<div class="seg" role="group" aria-label="View">
			<button type="button" class:on={view === 'rendered'} onclick={() => (view = 'rendered')}>
				Rendered
			</button>
			<button type="button" class:on={view === 'markdown'} onclick={() => (view = 'markdown')}>
				Markdown
			</button>
		</div>
		<button
			type="button"
			class="btn ghost icon"
			title="Copy Markdown"
			aria-label="Copy Markdown"
			onclick={copy}
		>
			{#if copied}<Check size={15} />{:else}<Copy size={15} />{/if}
		</button>
	</div>
	<div class="body">
		{#if saved === null}
			<p class="muted pad">Loading…</p>
		{:else if view === 'markdown'}
			<pre class="raw">{markdown}</pre>
		{:else}
			<!-- Sanitised with DOMPurify. -->
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			<div class="md prose" bind:this={rendered}>{@html html}</div>
		{/if}
	</div>
</div>

<style>
	.preview {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 10px;
		border-bottom: 1px solid var(--border);
	}
	.seg {
		display: inline-flex;
		padding: 2px;
		border-radius: var(--radius);
		background: var(--surface-2);
	}
	.seg button {
		padding: 3px 7px;
		white-space: nowrap;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		font-size: 12px;
		cursor: pointer;
	}
	.seg button.on {
		background: var(--surface);
		color: var(--text);
		box-shadow: var(--shadow-sm);
	}
	.bar .btn {
		margin-left: auto;
	}
	.body {
		flex: 1;
		overflow: auto;
	}
	.pad {
		padding: 16px;
	}
	.raw {
		margin: 0;
		padding: 16px 18px 40px;
		font-family: var(--font-mono);
		font-size: 12px;
		line-height: 1.55;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.md {
		padding: 16px 20px 48px;
		font-size: 14px;
		line-height: 1.6;
	}
	.md :global(h1) {
		font-size: 1.6em;
		margin: 0.2em 0 0.5em;
	}
	.md :global(h2) {
		font-size: 1.3em;
		margin: 1.4em 0 0.5em;
		padding-bottom: 0.25em;
		border-bottom: 1px solid var(--border);
	}
	.md :global(h3) {
		font-size: 1.1em;
		margin: 1.2em 0 0.4em;
	}
	.md :global(h4),
	.md :global(h5),
	.md :global(h6) {
		font-size: 1em;
		margin: 1em 0 0.3em;
	}
	.md :global(p),
	.md :global(ul),
	.md :global(ol),
	.md :global(table) {
		margin: 0 0 0.8em;
	}
	.md :global(img) {
		max-width: 100%;
		border-radius: var(--radius);
	}
	.md :global(table) {
		border-collapse: collapse;
		font-size: 13px;
	}
	.md :global(th),
	.md :global(td) {
		padding: 4px 8px;
		border: 1px solid var(--border);
	}
	.md :global(th) {
		background: var(--surface-2);
	}
	.md :global(li > input[type='checkbox']) {
		margin-right: 6px;
	}
	.md :global(ul:has(> li > input[type='checkbox'])) {
		list-style: none;
		padding-left: 0.4em;
	}
	.md :global(.mermaid-diagram) {
		margin: 0 0 1em;
		padding: 12px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface-2);
		text-align: center;
		overflow-x: auto;
	}
</style>
