<script lang="ts">
	import type { Card } from '#lib/model/types.ts';
	import { CARD_META } from '../canvas/cardMeta.ts';
	import HeadingBody from './HeadingBody.svelte';
	import NoteBody from './NoteBody.svelte';

	let { card, editing, ondone }: { card: Card; editing: boolean; ondone: () => void } = $props();
</script>

{#if card.type === 'note'}
	<NoteBody {card} {editing} {ondone} />
{:else if card.type === 'heading'}
	<HeadingBody {card} {editing} {ondone} />
{:else}
	<div class="todo muted">{CARD_META[card.type].label}</div>
{/if}
