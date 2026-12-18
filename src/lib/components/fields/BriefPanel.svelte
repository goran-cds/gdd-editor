<script lang="ts">
	import { PanelRightClose } from '@lucide/svelte';
	import { emptyField } from '#lib/model/factory.ts';
	import { SECTION_BLURBS, fieldsFor } from '#lib/model/sections.ts';
	import type {
		ChecklistItem,
		FieldDef,
		FieldType,
		FieldValue,
		FieldValueOf,
		RichDoc,
		Swatch
	} from '#lib/model/types.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore as ps } from '#lib/stores/project.svelte.ts';
	import RichText from '../cards/RichText.svelte';
	import ChecklistEditor from '../editors/ChecklistEditor.svelte';
	import ListEditor from '../editors/ListEditor.svelte';
	import SwatchEditor from '../editors/SwatchEditor.svelte';
	import TableEditor from '../editors/TableEditor.svelte';
	import TagsEditor from '../editors/TagsEditor.svelte';

	const section = $derived(ps.section(boardStore.sectionId));
	const isRoot = $derived(boardStore.id === boardStore.sectionId);
	const defs = $derived(section ? fieldsFor(section.kind) : []);

	let editingRich = $state<string | null>(null);

	function value<T extends FieldType>(def: FieldDef & { type: T }): FieldValueOf<T> {
		const v = boardStore.doc.fields[def.key];
		return (v && v.type === def.type ? v : emptyField(def)) as FieldValueOf<T>;
	}

	function set(def: FieldDef, v: FieldValue) {
		boardStore.setField(def.key, v, `field:${def.key}`);
	}
</script>

<aside class="brief" aria-label="Section brief">
	<header>
		<div>
			<h2>{isRoot ? 'Brief' : 'Board'}</h2>
			{#if isRoot && section}<p class="muted">{SECTION_BLURBS[section.kind]}</p>{/if}
		</div>
		<button
			type="button"
			class="btn ghost icon"
			title="Hide panel (Ctrl+\)"
			aria-label="Hide brief panel"
			onclick={() => editorUi.toggle('briefOpen')}
		>
			<PanelRightClose size={17} />
		</button>
	</header>

	<div class="fields">
		{#if !isRoot}
			<div class="field">
				<label class="label" for="board-title">Title</label>
				<input
					id="board-title"
					class="input"
					value={boardStore.doc.title}
					oninput={(e) => boardStore.setTitle(e.currentTarget.value)}
				/>
				<p class="hint">Sub-boards export as subsections of “{section?.title}”.</p>
			</div>
		{:else}
			{#each defs as def (def.key)}
				<div class="field">
					<span class="label" id="f-{def.key}">{def.label}</span>
					{#if def.hint}<p class="hint">{def.hint}</p>{/if}

					{#if def.type === 'text'}
						<input
							class="input"
							aria-labelledby="f-{def.key}"
							value={value({ ...def, type: 'text' }).value}
							placeholder={def.placeholder}
							oninput={(e) => set(def, { type: 'text', value: e.currentTarget.value })}
						/>
					{:else if def.type === 'longtext'}
						<div
							class="rich-field"
							class:editing={editingRich === def.key}
							role="textbox"
							tabindex={editingRich === def.key ? -1 : 0}
							aria-labelledby="f-{def.key}"
							onclick={() => (editingRich = def.key)}
							onkeydown={(e) => e.key === 'Enter' && (editingRich = def.key)}
						>
							<RichText
								doc={value({ ...def, type: 'longtext' }).doc}
								editing={editingRich === def.key}
								inlineToolbar
								placeholder={def.placeholder ?? 'Click to write…'}
								onchange={(doc: RichDoc) => set(def, { type: 'longtext', doc })}
								ondone={() => {
									if (editingRich === def.key) editingRich = null;
									boardStore.breakCoalescing();
								}}
							/>
						</div>
					{:else if def.type === 'tags'}
						<TagsEditor
							values={value({ ...def, type: 'tags' }).values}
							suggestions={def.suggestions}
							onchange={(values: string[]) => set(def, { type: 'tags', values })}
						/>
					{:else if def.type === 'list'}
						<ListEditor
							items={value({ ...def, type: 'list' }).items}
							ordered={def.key === 'steps'}
							placeholder={def.placeholder}
							onchange={(items: string[]) => set(def, { type: 'list', items })}
						/>
					{:else if def.type === 'checklist'}
						<ChecklistEditor
							items={value({ ...def, type: 'checklist' }).items}
							onchange={(items: ChecklistItem[]) => set(def, { type: 'checklist', items })}
						/>
					{:else if def.type === 'table'}
						{@const t = value({ ...def, type: 'table' })}
						<TableEditor
							columns={t.columns}
							rows={t.rows}
							onchange={(v: { columns: string[]; rows: string[][] }) =>
								set(def, { type: 'table', ...v })}
						/>
					{:else if def.type === 'swatches'}
						<SwatchEditor
							colors={value({ ...def, type: 'swatches' }).colors}
							onchange={(colors: Swatch[]) => set(def, { type: 'swatches', colors })}
						/>
					{/if}
				</div>
			{/each}
		{/if}
	</div>
</aside>

<style>
	.brief {
		display: flex;
		flex-direction: column;
		width: 360px;
		flex-shrink: 0;
		background: var(--surface);
		border-left: 1px solid var(--border);
		min-height: 0;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
		padding: 14px 10px 10px 18px;
		border-bottom: 1px solid var(--border);
	}
	h2 {
		margin: 0;
		font-size: 15px;
	}
	header p {
		margin: 2px 0 0;
		font-size: 12px;
	}
	.fields {
		flex: 1;
		overflow-y: auto;
		padding: 8px 18px 40px;
	}
	.field {
		padding: 12px 0;
		border-bottom: 1px solid var(--border);
	}
	.field:last-child {
		border-bottom: 0;
	}
	.label {
		display: block;
		margin-bottom: 6px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.02em;
		color: var(--text-muted);
		text-transform: uppercase;
	}
	.hint {
		margin: -2px 0 8px;
		font-size: 12px;
		color: var(--text-faint);
	}
	.rich-field {
		min-height: 36px;
		padding: 6px 8px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		cursor: text;
	}
	.rich-field:hover {
		border-color: var(--border-strong);
	}
	.rich-field.editing {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--accent-soft);
	}
</style>
