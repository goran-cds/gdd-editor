<script lang="ts">
	import { ExternalLink, Link } from '@lucide/svelte';
	import type { LinkCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: LinkCard; editing: boolean; ondone: () => void } =
		$props();

	/** Only http(s)/mailto links are opened; anything else is shown as text. */
	const href = $derived.by(() => {
		const raw = card.data.url.trim();
		if (!raw) return null;
		const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
		try {
			const u = new URL(withScheme);
			return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : null;
		} catch {
			return null;
		}
	});
	const host = $derived.by(() => {
		try {
			return href ? new URL(href).host || href : card.data.url;
		} catch {
			return card.data.url;
		}
	});

	const set = (patch: Partial<LinkCard['data']>) =>
		boardStore.updateData<LinkCard>(card.id, patch, `link:${card.id}`);
</script>

{#if editing}
	<EditArea {ondone}>
		<input
			class="card-field"
			value={card.data.url}
			placeholder="https://…"
			aria-label="URL"
			oninput={(e) => set({ url: e.currentTarget.value })}
		/>
		<input
			class="card-field"
			value={card.data.title ?? ''}
			placeholder="Title"
			aria-label="Title"
			oninput={(e) => set({ title: e.currentTarget.value })}
		/>
		<textarea
			class="card-field"
			rows="2"
			value={card.data.description ?? ''}
			placeholder="Why is this useful? (optional)"
			aria-label="Description"
			oninput={(e) => set({ description: e.currentTarget.value })}></textarea>
	</EditArea>
{:else}
	<div class="link">
		<div class="icon"><Link size={16} /></div>
		<div class="text">
			<div class="title">{card.data.title || host || 'Double-click to add a link'}</div>
			{#if card.data.description}<div class="desc">{card.data.description}</div>{/if}
			{#if host && card.data.title}<div class="host">{host}</div>{/if}
		</div>
		{#if href}
			<a
				class="open nodrag"
				{href}
				target="_blank"
				rel="noopener noreferrer"
				title="Open link"
				aria-label="Open link"
			>
				<ExternalLink size={14} />
			</a>
		{/if}
	</div>
{/if}

<style>
	.link {
		display: flex;
		gap: 10px;
		align-items: flex-start;
	}
	.icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: var(--radius);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	.title {
		font-weight: 600;
		word-wrap: break-word;
	}
	.desc {
		margin-top: 2px;
		color: var(--text-muted);
		font-size: 13px;
	}
	.host {
		margin-top: 2px;
		color: var(--text-faint);
		font-size: 12px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.open {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: var(--radius-sm);
		color: var(--text-muted);
	}
	.open:hover {
		background: var(--surface-hover);
		color: var(--accent);
	}
	textarea.card-field {
		resize: vertical;
	}
</style>
