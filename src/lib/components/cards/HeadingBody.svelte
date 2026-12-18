<script lang="ts">
	import type { HeadingCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { focusWhenVisible } from '#lib/util/focus.ts';

	let { card, editing, ondone }: { card: HeadingCard; editing: boolean; ondone: () => void } =
		$props();

	function autosize(node: HTMLTextAreaElement) {
		const fit = () => {
			node.style.height = 'auto';
			node.style.height = `${node.scrollHeight}px`;
		};
		fit();
		focusWhenVisible(node, () => {
			node.focus();
			node.select();
		});
		node.addEventListener('input', fit);
		return { destroy: () => node.removeEventListener('input', fit) };
	}
</script>

{#if editing}
	<textarea
		class="heading level-{card.data.level} nodrag nowheel"
		rows="1"
		value={card.data.text}
		use:autosize
		oninput={(e) =>
			boardStore.updateData<HeadingCard>(
				card.id,
				{ text: e.currentTarget.value.replace(/\n/g, ' ') },
				`heading:${card.id}`
			)}
		onkeydown={(e) => {
			if (e.key === 'Enter' || e.key === 'Escape') {
				e.preventDefault();
				ondone();
			}
		}}
		onblur={ondone}></textarea>
{:else}
	<div class="heading level-{card.data.level}" class:empty={!card.data.text.trim()}>
		{card.data.text.trim() || 'Heading'}
	</div>
{/if}

<style>
	.heading {
		display: block;
		width: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		font-weight: 700;
		line-height: 1.2;
		resize: none;
		overflow: hidden;
		outline: none;
		word-wrap: break-word;
	}
	.level-1 {
		font-size: 26px;
	}
	.level-2 {
		font-size: 19px;
	}
	.empty {
		color: var(--text-faint);
	}
</style>
