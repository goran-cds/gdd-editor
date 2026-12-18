<script lang="ts">
	import type { Swatch, SwatchCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import SwatchEditor from '../editors/SwatchEditor.svelte';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: SwatchCard; editing: boolean; ondone: () => void } =
		$props();
</script>

{#if editing}
	<EditArea {ondone}>
		<input
			class="card-title"
			value={card.data.title ?? ''}
			placeholder="Palette name (optional)"
			oninput={(e) =>
				boardStore.updateData<SwatchCard>(
					card.id,
					{ title: e.currentTarget.value },
					`swatch:${card.id}`
				)}
		/>
		<SwatchEditor
			colors={card.data.colors}
			onchange={(colors: Swatch[]) =>
				boardStore.updateData<SwatchCard>(card.id, { colors }, `swatch:${card.id}`)}
		/>
	</EditArea>
{:else}
	{#if card.data.title}<span class="card-title">{card.data.title}</span>{/if}
	<div class="chips">
		{#each card.data.colors as color, i (i)}
			<div class="chip">
				<div class="fill" style:background={color.hex}></div>
				<div class="hex">{color.hex}</div>
				{#if color.name}<div class="name">{color.name}</div>{/if}
			</div>
		{:else}
			<span class="muted">Double-click to add colours</span>
		{/each}
	</div>
{/if}

<style>
	.chips {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
		gap: 6px;
	}
	.fill {
		height: 44px;
		border-radius: var(--radius-sm);
		border: 1px solid rgb(0 0 0 / 0.08);
	}
	.hex {
		margin-top: 3px;
		font-family: var(--font-mono);
		font-size: 11px;
	}
	.name {
		color: var(--text-muted);
		font-size: 11px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
