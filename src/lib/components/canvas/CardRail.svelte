<script lang="ts">
	import { useSvelteFlow } from '@xyflow/svelte';
	import { CARD_TYPES, type CardType } from '#lib/model/types.ts';
	import { createCardAt, createCardCentered } from './actions.ts';
	import { CARD_META } from './cardMeta.ts';

	const flow = useSvelteFlow();

	let ghost = $state<{ type: CardType; x: number; y: number } | null>(null);
	let addCount = 0;

	function canvasRect() {
		return document.querySelector('.canvas')?.getBoundingClientRect();
	}

	/** Click: add at the viewport centre (cascading). Drag: drop where released. */
	function onPointerDown(e: PointerEvent, type: CardType) {
		if (e.button !== 0) return;
		e.preventDefault();
		const start = { x: e.clientX, y: e.clientY };
		let dragging = false;

		const move = (ev: PointerEvent) => {
			if (!dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return;
			dragging = true;
			ghost = { type, x: ev.clientX, y: ev.clientY };
		};
		const up = (ev: PointerEvent) => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			ghost = null;
			const r = canvasRect();
			if (!r) return;
			if (!dragging) {
				const c = flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
				const offset = (addCount++ % 6) * 24;
				void createCardCentered(type, c.x + offset, c.y + offset);
				return;
			}
			const inside =
				ev.clientX >= r.left &&
				ev.clientX <= r.right &&
				ev.clientY >= r.top &&
				ev.clientY <= r.bottom;
			if (!inside) return;
			const p = flow.screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
			void createCardAt(type, p.x - 16, p.y - 16);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	}
</script>

<div class="rail" role="toolbar" aria-label="Add cards" aria-orientation="vertical">
	{#each CARD_TYPES as type (type)}
		{@const meta = CARD_META[type]}
		<button
			type="button"
			class="tool"
			title="{meta.label}{meta.shortcut
				? ` (${meta.shortcut})`
				: ''} — click or drag onto the board"
			onpointerdown={(e) => onPointerDown(e, type)}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					const r = canvasRect();
					if (!r) return;
					const c = flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
					void createCardCentered(type, c.x, c.y);
				}
			}}
		>
			<meta.icon size={20} />
			<span>{meta.label}</span>
		</button>
	{/each}
</div>

{#if ghost}
	{@const meta = CARD_META[ghost.type]}
	<div class="ghost" style:left="{ghost.x - 16}px" style:top="{ghost.y - 16}px">
		<meta.icon size={16} />
		{meta.label}
	</div>
{/if}

<style>
	.rail {
		display: flex;
		flex-direction: column;
		gap: 2px;
		width: 68px;
		padding: 8px 6px;
		overflow-y: auto;
		background: var(--surface);
		border-right: 1px solid var(--border);
	}
	.tool {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 8px 2px 6px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--text-muted);
		font-size: 10.5px;
		cursor: grab;
		user-select: none;
		touch-action: none;
	}
	.tool:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.ghost {
		position: fixed;
		z-index: 1500;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 12px;
		background: var(--surface);
		border: 1px solid var(--accent);
		border-radius: 6px;
		box-shadow: var(--shadow-lg);
		pointer-events: none;
		opacity: 0.92;
	}
</style>
