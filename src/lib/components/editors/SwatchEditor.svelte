<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import type { Swatch } from '#lib/model/types.ts';

	interface Props {
		colors: Swatch[];
		onchange: (colors: Swatch[]) => void;
	}
	let { colors, onchange }: Props = $props();

	const patch = (i: number, p: Partial<Swatch>) =>
		onchange(colors.map((c, j) => (j === i ? { ...c, ...p } : c)));

	function normalizeHex(value: string): string | null {
		const v = value.trim().replace(/^#?/, '#');
		if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
		if (/^#[0-9a-f]{3}$/i.test(v))
			return ('#' + [...v.slice(1)].map((ch) => ch + ch).join('')).toLowerCase();
		return null;
	}

	function randomColor() {
		const h = Math.floor(Math.random() * 360);
		const s = 55 + Math.random() * 20;
		const l = 45 + Math.random() * 15;
		const a = (s * Math.min(l, 100 - l)) / 10000;
		const f = (n: number) => {
			const k = (n + h / 30) % 12;
			const c = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
			return Math.round(255 * c)
				.toString(16)
				.padStart(2, '0');
		};
		return `#${f(0)}${f(8)}${f(4)}`;
	}
</script>

<div class="swatches">
	{#each colors as color, i (i)}
		<div class="swatch">
			<label class="chip" style:background={color.hex} title="Pick colour">
				<input
					type="color"
					value={color.hex}
					oninput={(e) => patch(i, { hex: e.currentTarget.value })}
				/>
			</label>
			<div class="meta">
				<input
					class="hex"
					value={color.hex}
					aria-label="Hex colour"
					onchange={(e) => {
						const hex = normalizeHex(e.currentTarget.value);
						if (hex) patch(i, { hex });
						else e.currentTarget.value = color.hex;
					}}
				/>
				<input
					class="name"
					value={color.name ?? ''}
					placeholder="Name"
					aria-label="Colour name"
					oninput={(e) => patch(i, { name: e.currentTarget.value })}
				/>
			</div>
			<button
				type="button"
				class="remove"
				aria-label="Remove colour"
				onclick={() => onchange(colors.filter((_, j) => j !== i))}
			>
				<X size={12} />
			</button>
		</div>
	{/each}
	<button
		type="button"
		class="add"
		title="Add colour"
		onclick={() => onchange([...colors, { hex: randomColor() }])}
	>
		<Plus size={16} />
	</button>
</div>

<style>
	.swatches {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		gap: 8px;
	}
	.swatch {
		position: relative;
		display: flex;
		flex-direction: column;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--surface);
	}
	.chip {
		display: block;
		height: 44px;
		cursor: pointer;
	}
	.chip input {
		width: 0;
		height: 0;
		opacity: 0;
		position: absolute;
	}
	.meta {
		display: flex;
		flex-direction: column;
		padding: 3px 4px 4px;
	}
	.meta input {
		width: 100%;
		min-width: 0;
		padding: 1px 3px;
		border: 1px solid transparent;
		border-radius: 3px;
		background: transparent;
		font-size: 11.5px;
	}
	.meta input:focus {
		outline: none;
		border-color: var(--accent);
	}
	.hex {
		font-family: var(--font-mono);
	}
	.name {
		color: var(--text-muted);
	}
	.remove {
		position: absolute;
		top: 3px;
		right: 3px;
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.35);
		color: #fff;
		cursor: pointer;
		opacity: 0;
	}
	.swatch:hover .remove {
		opacity: 1;
	}
	.add {
		display: grid;
		place-items: center;
		min-height: 92px;
		border: 1px dashed var(--border-strong);
		border-radius: var(--radius);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
	}
	.add:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
</style>
