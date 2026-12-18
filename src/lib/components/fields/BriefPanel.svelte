<script lang="ts">
	import { briefProgress } from '#lib/model/brief.ts';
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
	const progress = $derived(
		section ? briefProgress(section.kind, boardStore.doc.fields) : { filled: 0, total: 0 }
	);
	const defs = $derived(section ? fieldsFor(section.kind) : []);

	let editingRich = $state<string | null>(null);
	let flashKey = $state<string | null>(null);

	// Scroll to a field requested by search and briefly highlight it.
	$effect(() => {
		const key = editorUi.focusFieldKey;
		if (!key) return;
		editorUi.focusFieldKey = null;
		requestAnimationFrame(() => {
			document
				.getElementById(`field-${key}`)
				?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			flashKey = key;
			setTimeout(() => (flashKey = null), 1600);
		});
	});

	function value<T extends FieldType>(def: FieldDef & { type: T }): FieldValueOf<T> {
		const v = boardStore.doc.fields[def.key];
		return (v && v.type === def.type ? v : emptyField(def)) as FieldValueOf<T>;
	}

	function set(def: FieldDef, v: FieldValue) {
		boardStore.setField(def.key, v, `field:${def.key}`);
	}
</script>

<div class="brief">
	{#if isRoot && section}
		<div class="intro">
			<p class="blurb">{SECTION_BLURBS[section.kind]}</p>
			<p class="muted">
				Your answers here open the {section.title} section of the exported GDD, before the cards on the
				board. Empty fields are left out.
			</p>
			<p class="progress muted">{progress.filled} of {progress.total} answered</p>
		</div>
	{/if}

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
				<div class="field" id="field-{def.key}" class:flash={flashKey === def.key}>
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
</div>

<style>
	.brief {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}
	.intro {
		padding: 12px 18px 10px;
		border-bottom: 1px solid var(--border);
		font-size: 12.5px;
	}
	.intro p {
		margin: 0 0 4px;
	}
	.intro .blurb {
		font-weight: 600;
	}
	.intro .progress {
		margin: 6px 0 0;
		font-size: 11.5px;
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
	.field.flash {
		animation: flash 1.6s ease-out;
	}
	@keyframes flash {
		from {
			background: var(--accent-soft);
		}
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
