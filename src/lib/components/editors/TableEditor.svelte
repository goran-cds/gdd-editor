<script lang="ts">
	import { Plus, X } from '@lucide/svelte';
	import { tick } from 'svelte';

	interface Props {
		columns: string[];
		rows: string[][];
		onchange: (value: { columns: string[]; rows: string[][] }) => void;
	}
	let { columns, rows, onchange }: Props = $props();

	let tableEl: HTMLTableElement | undefined = $state();

	const emit = (cols: string[], rs: string[][]) => onchange({ columns: cols, rows: rs });

	function setHeader(c: number, value: string) {
		emit(
			columns.map((v, j) => (j === c ? value : v)),
			rows
		);
	}
	function setCell(r: number, c: number, value: string) {
		emit(
			columns,
			rows.map((row, i) => (i === r ? row.map((v, j) => (j === c ? value : v)) : row))
		);
	}
	async function addRow(focus = true) {
		emit(columns, [...rows, columns.map(() => '')]);
		if (!focus) return;
		await tick();
		tableEl?.querySelector<HTMLInputElement>('tbody tr:last-child input')?.focus();
	}
	function removeRow(r: number) {
		emit(
			columns,
			rows.filter((_, i) => i !== r)
		);
	}
	async function addColumn() {
		emit(
			[...columns, `Column ${columns.length + 1}`],
			rows.map((row) => [...row, ''])
		);
		await tick();
		const inputs = tableEl?.querySelectorAll<HTMLInputElement>('thead input');
		inputs?.[inputs.length - 1]?.select();
	}
	function removeColumn(c: number) {
		if (columns.length <= 1) return;
		emit(
			columns.filter((_, j) => j !== c),
			rows.map((row) => row.filter((_, j) => j !== c))
		);
	}

	function cellKeydown(e: KeyboardEvent, r: number) {
		if (e.key === 'Enter') {
			e.preventDefault();
			const td = (e.currentTarget as HTMLElement).closest('td');
			const index = td ? [...(td.parentElement?.children ?? [])].indexOf(td) : 0;
			if (r === rows.length - 1) {
				void addRow(false).then(async () => {
					await tick();
					tableEl
						?.querySelectorAll<HTMLInputElement>(
							`tbody tr:last-child td:nth-child(${index + 1}) input`
						)[0]
						?.focus();
				});
			} else {
				tableEl
					?.querySelectorAll<HTMLInputElement>(
						`tbody tr:nth-child(${r + 2}) td:nth-child(${index + 1}) input`
					)[0]
					?.focus();
			}
		}
	}
</script>

<div class="table-wrap">
	<table bind:this={tableEl}>
		<thead>
			<tr>
				{#each columns as col, c (c)}
					<th>
						<input
							value={col}
							aria-label="Column name"
							oninput={(e) => setHeader(c, e.currentTarget.value)}
						/>
						{#if columns.length > 1}
							<button
								type="button"
								class="x"
								title="Remove column"
								aria-label="Remove column"
								onclick={() => removeColumn(c)}
							>
								<X size={11} />
							</button>
						{/if}
					</th>
				{/each}
				<th class="tool">
					<button
						type="button"
						class="icon-btn"
						title="Add column"
						aria-label="Add column"
						onclick={addColumn}
					>
						<Plus size={13} />
					</button>
				</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row, r (r)}
				<tr>
					{#each columns, c (c)}
						<td>
							<input
								value={row[c] ?? ''}
								aria-label="{columns[c]} row {r + 1}"
								oninput={(e) => setCell(r, c, e.currentTarget.value)}
								onkeydown={(e) => cellKeydown(e, r)}
							/>
						</td>
					{/each}
					<td class="tool">
						<button
							type="button"
							class="icon-btn x-row"
							title="Remove row"
							aria-label="Remove row"
							onclick={() => removeRow(r)}
						>
							<X size={12} />
						</button>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<button type="button" class="add" onclick={() => void addRow()}>
	<Plus size={13} /> Add row
</button>

<style>
	.table-wrap {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}
	th,
	td {
		position: relative;
		padding: 0;
		border: 1px solid var(--border);
	}
	th {
		background: var(--surface-2);
	}
	th.tool,
	td.tool {
		width: 26px;
		border: 0;
		background: none;
	}
	input {
		width: 100%;
		min-width: 104px;
		height: 28px;
		padding: 0 6px;
		border: 0;
		background: transparent;
	}
	th input {
		font-weight: 600;
	}
	input:focus {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.x {
		position: absolute;
		top: 2px;
		right: 2px;
		display: grid;
		place-items: center;
		width: 16px;
		height: 16px;
		padding: 0;
		border: 0;
		border-radius: 3px;
		background: var(--surface);
		color: var(--text-faint);
		cursor: pointer;
		opacity: 0;
	}
	th:hover .x {
		opacity: 1;
	}
	.x:hover {
		color: var(--danger);
	}
	.icon-btn {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		margin: 0 auto;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-faint);
		cursor: pointer;
	}
	.icon-btn:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
	.x-row {
		opacity: 0;
	}
	tr:hover .x-row {
		opacity: 1;
	}
	.x-row:hover {
		color: var(--danger);
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-top: 4px;
		padding: 2px 4px;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		font-size: 12px;
		cursor: pointer;
	}
	.add:hover {
		background: var(--surface-hover);
		color: var(--text);
	}
</style>
