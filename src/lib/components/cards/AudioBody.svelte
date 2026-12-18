<script lang="ts">
	import { AudioLines, Replace } from '@lucide/svelte';
	import { api, assetUrl } from '#lib/api.ts';
	import type { AudioCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { pickFiles } from '../canvas/actions.ts';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: AudioCard; editing: boolean; ondone: () => void } =
		$props();

	const url = $derived(card.data.src ? assetUrl(boardStore.slug, card.data.src) : null);

	async function replace() {
		const [file] = await pickFiles('audio/*', false);
		if (!file) return;
		try {
			const { src } = await api.uploadAsset(boardStore.slug, file, file.name);
			boardStore.updateData<AudioCard>(card.id, { src });
		} catch (err) {
			toasts.error(err);
		}
	}
</script>

<div class="head">
	<span class="icon"><AudioLines size={16} /></span>
	{#if editing}
		<EditArea {ondone}>
			<input
				class="card-title"
				value={card.data.caption ?? ''}
				placeholder="What is this sound?"
				oninput={(e) =>
					boardStore.updateData<AudioCard>(
						card.id,
						{ caption: e.currentTarget.value },
						`audio:${card.id}`
					)}
			/>
			<button type="button" class="btn replace" onclick={replace}>
				<Replace size={13} /> Replace file
			</button>
		</EditArea>
	{:else}
		<span class="card-title">{card.data.caption || 'Audio clip'}</span>
	{/if}
</div>
{#if url}
	<audio class="nodrag" controls preload="metadata" src={url}></audio>
{:else}
	<p class="muted">No audio file</p>
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		margin-bottom: 4px;
	}
	.head :global(.edit-area) {
		flex: 1;
	}
	.icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: var(--radius-sm);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.head .card-title {
		margin-top: 3px;
	}
	audio {
		display: block;
		width: 100%;
		height: 36px;
	}
	.replace {
		height: 26px;
		margin-bottom: 6px;
		padding: 0 8px;
		font-size: 12px;
	}
</style>
