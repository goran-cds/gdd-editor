<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { focusWhenVisible } from '#lib/util/focus.ts';

	interface Props {
		ondone: () => void;
		children: Snippet;
		autofocus?: boolean;
	}
	let { ondone, children, autofocus = true }: Props = $props();

	let el: HTMLDivElement | undefined = $state();

	onMount(() => {
		if (!autofocus || !el) return;
		const target = el.querySelector<HTMLElement>(
			'input:not([type=checkbox]):not([type=color]), textarea'
		);
		// Select existing text so typing replaces defaults like "Column".
		if (target)
			focusWhenVisible(target, () => {
				target.focus();
				if (target instanceof HTMLInputElement) target.select();
			});
	});

	function onFocusOut() {
		// Defer: editors move focus between their own inputs (and re-render) on the next tick.
		setTimeout(() => {
			if (el && !el.contains(document.activeElement)) ondone();
		}, 0);
	}
</script>

<!-- Esc bubbling up from the inputs inside ends editing. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={el}
	class="edit-area nodrag nowheel nopan"
	role="group"
	onfocusout={onFocusOut}
	onkeydown={(e) => {
		if (e.key === 'Escape') {
			e.stopPropagation();
			ondone();
		} else if (e.key === 'Enter' && (e.target as HTMLElement).matches('input.card-title')) {
			// Enter in a card title jumps to the first field below it.
			e.preventDefault();
			const fields = [
				...(el?.querySelectorAll<HTMLElement>(
					'input:not([type=checkbox]):not([type=color]), textarea'
				) ?? [])
			];
			const next = fields[fields.indexOf(e.target as HTMLElement) + 1];
			if (next) next.focus();
			else el?.querySelector<HTMLButtonElement>('button.add')?.click();
		}
	}}
>
	{@render children()}
</div>

<style>
	.edit-area {
		cursor: auto;
	}
</style>
