<script lang="ts">
	import type { NoteCard, RichDoc } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import RichText from './RichText.svelte';

	let { card, editing, ondone }: { card: NoteCard; editing: boolean; ondone: () => void } =
		$props();
</script>

<RichText
	doc={card.data.doc}
	{editing}
	placeholder="Double-click to write…"
	onchange={(doc: RichDoc) => boardStore.updateData<NoteCard>(card.id, { doc }, `note:${card.id}`)}
	{ondone}
/>
