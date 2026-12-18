<script lang="ts">
	import { ExternalLink, ImageOff, Replace } from '@lucide/svelte';
	import { api, assetUrl } from '#lib/api.ts';
	import type { ImageCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { pickFiles } from '../canvas/actions.ts';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: ImageCard; editing: boolean; ondone: () => void } =
		$props();

	const url = $derived(card.data.src ? assetUrl(boardStore.slug, card.data.src) : null);
	let failed = $state(false);

	const set = (patch: Partial<ImageCard['data']>) =>
		boardStore.updateData<ImageCard>(card.id, patch, `image:${card.id}`);

	async function replace() {
		const [file] = await pickFiles('image/*', false);
		if (!file) return;
		try {
			const { src } = await api.uploadAsset(boardStore.slug, file, file.name);
			failed = false;
			set({ src });
		} catch (err) {
			toasts.error(err);
		}
	}
</script>

<div class="image">
	{#if url && !failed}
		<img src={url} alt={card.data.alt ?? ''} draggable="false" onerror={() => (failed = true)} />
	{:else}
		<div class="missing">
			<ImageOff size={24} />
			<span>{failed ? 'Image file not found' : 'No image'}</span>
		</div>
	{/if}

	{#if card.data.caption && !editing}
		<div class="caption">{card.data.caption}</div>
	{/if}

	{#if editing}
		<div class="panel">
			<EditArea {ondone}>
				<input
					class="card-field"
					value={card.data.caption ?? ''}
					placeholder="Caption"
					aria-label="Caption"
					oninput={(e) => set({ caption: e.currentTarget.value })}
				/>
				<input
					class="card-field"
					value={card.data.alt ?? ''}
					placeholder="Alt text (describes the image)"
					aria-label="Alt text"
					oninput={(e) => set({ alt: e.currentTarget.value })}
				/>
				<div class="buttons">
					<button type="button" class="btn" onclick={replace}><Replace size={14} /> Replace</button>
					{#if url}
						<a class="btn" href={url} target="_blank" rel="noopener">
							<ExternalLink size={14} /> Full size
						</a>
					{/if}
				</div>
			</EditArea>
		</div>
	{/if}
</div>

<style>
	.image {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		border-radius: 5px;
		background: var(--surface-2);
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		user-select: none;
	}
	.missing {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 100%;
		color: var(--text-faint);
		font-size: 12px;
	}
	.caption {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 18px 10px 7px;
		background: linear-gradient(transparent, rgb(0 0 0 / 0.6));
		color: #fff;
		font-size: 12.5px;
		line-height: 1.35;
	}
	.panel {
		position: absolute;
		left: 6px;
		right: 6px;
		bottom: 6px;
		padding: 2px 8px 8px;
		background: var(--surface);
		border-radius: var(--radius);
		box-shadow: var(--shadow-lg);
	}
	.buttons {
		display: flex;
		gap: 6px;
		margin-top: 6px;
	}
	.buttons .btn {
		height: 28px;
		padding: 0 8px;
		font-size: 12.5px;
		text-decoration: none;
	}
</style>
