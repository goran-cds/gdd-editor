<script lang="ts" module>
	import type { Component } from 'svelte';

	export interface MenuItem {
		label: string;
		icon?: Component<{ size?: number }>;
		shortcut?: string;
		danger?: boolean;
		disabled?: boolean;
		/** Visual separator above this item. */
		separator?: boolean;
		onselect: () => void;
	}
</script>

<script lang="ts">
	interface Props {
		/** Viewport coordinates of the top-left corner (adjusted to stay on screen). */
		x: number;
		y: number;
		items: MenuItem[];
		onclose: () => void;
	}

	let { x, y, items, onclose }: Props = $props();

	let el: HTMLDivElement | undefined = $state();
	let pos = $state({ left: 0, top: 0 });

	$effect(() => {
		pos = { left: x, top: y };
		if (!el) return;
		const r = el.getBoundingClientRect();
		pos = {
			left: Math.max(8, Math.min(x, innerWidth - r.width - 8)),
			top: Math.max(8, Math.min(y, innerHeight - r.height - 8))
		};
		el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
	});

	function onWindowPointerDown(e: PointerEvent) {
		if (el && !el.contains(e.target as Node)) onclose();
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			onclose();
		}
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			const buttons = [...(el?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
			const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
			const next = e.key === 'ArrowDown' ? i + 1 : i - 1;
			buttons[(next + buttons.length) % buttons.length]?.focus();
		}
	}
</script>

<svelte:window onpointerdown={onWindowPointerDown} onblur={onclose} />

<div
	class="menu"
	role="menu"
	tabindex="-1"
	bind:this={el}
	style:left="{pos.left}px"
	style:top="{pos.top}px"
	onkeydown={onKeydown}
	oncontextmenu={(e) => e.preventDefault()}
>
	{#each items as item (item.label)}
		{#if item.separator}<hr />{/if}
		<button
			type="button"
			role="menuitem"
			class:danger={item.danger}
			disabled={item.disabled}
			onclick={() => {
				onclose();
				item.onselect();
			}}
		>
			{#if item.icon}<item.icon size={15} />{:else}<span class="noicon"></span>{/if}
			<span class="label">{item.label}</span>
			{#if item.shortcut}<kbd>{item.shortcut}</kbd>{/if}
		</button>
	{/each}
</div>

<style>
	.menu {
		position: fixed;
		z-index: 1000;
		min-width: 190px;
		padding: 4px;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow-lg);
	}
	button {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		height: 30px;
		padding: 0 10px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		text-align: left;
		cursor: pointer;
	}
	button:hover:not(:disabled),
	button:focus-visible {
		background: var(--surface-hover);
		outline: none;
	}
	button:disabled {
		opacity: 0.45;
		cursor: default;
	}
	button.danger {
		color: var(--danger);
	}
	.noicon {
		width: 15px;
	}
	.label {
		flex: 1;
	}
	kbd {
		font-family: inherit;
		font-size: 11px;
		color: var(--text-faint);
	}
	hr {
		margin: 4px 2px;
		border: 0;
		border-top: 1px solid var(--border);
	}
</style>
