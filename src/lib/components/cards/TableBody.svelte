<script lang="ts">
	import type { TableCard } from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import TableEditor from '../editors/TableEditor.svelte';
	import EditArea from './EditArea.svelte';

	let { card, editing, ondone }: { card: TableCard; editing: boolean; ondone: () => void } =
		$props();
</script>

{#if editing}
	<EditArea {ondone}>
		<input
			class="card-title"
			value={card.data.title ?? ''}
			placeholder="Table title (optional)"
			oninput={(e) =>
				boardStore.updateData<TableCard>(
					card.id,
					{ title: e.currentTarget.value },
					`table:${card.id}`
				)}
		/>
		<TableEditor
			columns={card.data.columns}
			rows={card.data.rows}
			onchange={(v: { columns: string[]; rows: string[][] }) =>
				boardStore.updateData<TableCard>(card.id, v, `table:${card.id}`)}
		/>
	</EditArea>
{:else}
	{#if card.data.title}<span class="card-title">{card.data.title}</span>{/if}
	<div class="wrap">
		<table>
			<thead>
				<tr>
					{#each card.data.columns as col, c (c)}<th>{col}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each card.data.rows as row, r (r)}
					<tr>
						{#each card.data.columns, c (c)}<td>{row[c] ?? ''}</td>{/each}
					</tr>
				{:else}
					<tr>
						<td class="empty" colspan={card.data.columns.length}>Double-click to add rows</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.wrap {
		overflow: hidden;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		table-layout: auto;
	}
	th,
	td {
		padding: 4px 7px;
		border: 1px solid var(--border);
		text-align: left;
		vertical-align: top;
		word-wrap: break-word;
	}
	th {
		background: var(--surface-2);
		font-weight: 600;
	}
	td {
		height: 26px;
	}
	.empty {
		color: var(--text-faint);
		text-align: center;
	}
</style>
