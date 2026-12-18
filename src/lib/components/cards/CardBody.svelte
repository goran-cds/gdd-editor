<script lang="ts">
	import type { Card } from '#lib/model/types.ts';
	import { CARD_META } from '../canvas/cardMeta.ts';
	import AudioBody from './AudioBody.svelte';
	import ChecklistBody from './ChecklistBody.svelte';
	import HeadingBody from './HeadingBody.svelte';
	import ImageBody from './ImageBody.svelte';
	import LinkBody from './LinkBody.svelte';
	import NoteBody from './NoteBody.svelte';
	import SwatchBody from './SwatchBody.svelte';
	import TableBody from './TableBody.svelte';

	let { card, editing, ondone }: { card: Card; editing: boolean; ondone: () => void } = $props();
</script>

{#if card.type === 'note'}
	<NoteBody {card} {editing} {ondone} />
{:else if card.type === 'heading'}
	<HeadingBody {card} {editing} {ondone} />
{:else if card.type === 'checklist'}
	<ChecklistBody {card} {editing} {ondone} />
{:else if card.type === 'table'}
	<TableBody {card} {editing} {ondone} />
{:else if card.type === 'link'}
	<LinkBody {card} {editing} {ondone} />
{:else if card.type === 'swatch'}
	<SwatchBody {card} {editing} {ondone} />
{:else if card.type === 'image'}
	<ImageBody {card} {editing} {ondone} />
{:else if card.type === 'audio'}
	<AudioBody {card} {editing} {ondone} />
{:else}
	<div class="muted">{CARD_META[card.type].label}</div>
{/if}
