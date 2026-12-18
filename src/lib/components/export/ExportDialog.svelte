<script lang="ts">
	import { Download, FileText, Files, FolderOutput } from '@lucide/svelte';
	import { api, exportZipUrl } from '#lib/api.ts';
	import { boardStore } from '#lib/stores/board.svelte.ts';
	import { editorUi } from '#lib/stores/editor.svelte.ts';
	import { projectStore } from '#lib/stores/project.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import Modal from '../ui/Modal.svelte';

	let mode = $state<'single' | 'multi'>('single');
	let busy = $state(false);
	let result = $state<{ files: string[]; assets: number } | null>(null);

	$effect(() => {
		if (editorUi.exportOpen) result = null;
	});

	async function writeToDisk() {
		busy = true;
		try {
			await boardStore.flush();
			result = await api.writeExport(projectStore.slug, mode);
			toasts.show('Export written', 'success');
		} catch (err) {
			toasts.error(err);
		} finally {
			busy = false;
		}
	}

	async function download() {
		await boardStore.flush();
		const a = document.createElement('a');
		a.href = exportZipUrl(projectStore.slug, mode);
		a.download = '';
		a.click();
	}
</script>

<Modal bind:open={editorUi.exportOpen} title="Export as Markdown" width="520px">
	<div class="modes" role="radiogroup" aria-label="Format">
		<label class="mode" class:on={mode === 'single'}>
			<input type="radio" bind:group={mode} value="single" />
			<FileText size={22} />
			<span>
				<strong>One document</strong>
				<small>GDD.md with a table of contents</small>
			</span>
		</label>
		<label class="mode" class:on={mode === 'multi'}>
			<input type="radio" bind:group={mode} value="multi" />
			<Files size={22} />
			<span>
				<strong>One file per section</strong>
				<small>README.md + sections/01-overview.md …</small>
			</span>
		</label>
	</div>
	<p class="muted note">
		Hidden sections are skipped. Images and audio are copied to <code>assets/</code>. Writing to the
		project folder replaces <code>projects/{projectStore.slug}/export/</code>.
	</p>

	{#if result}
		<div class="result">
			<strong>Written to projects/{projectStore.slug}/</strong>
			<ul>
				{#each result.files as f (f)}<li><code>{f}</code></li>{/each}
				{#if result.assets}<li>
						{result.assets} asset file{result.assets === 1 ? '' : 's'} in
						<code>export/assets/</code>
					</li>{/if}
			</ul>
		</div>
	{/if}

	{#snippet actions()}
		<button class="btn" type="button" onclick={download}>
			<Download size={15} /> Download .zip
		</button>
		<button class="btn primary" type="button" disabled={busy} onclick={writeToDisk}>
			<FolderOutput size={15} /> Write to project folder
		</button>
	{/snippet}
</Modal>

<style>
	.modes {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.mode {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		cursor: pointer;
	}
	.mode.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--accent-soft);
	}
	.mode input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.mode span {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.mode small {
		color: var(--text-muted);
		font-size: 12px;
	}
	.note {
		margin: 12px 0 0;
		font-size: 12.5px;
	}
	code {
		font-family: var(--font-mono);
		font-size: 11.5px;
		background: var(--surface-2);
		padding: 1px 4px;
		border-radius: 3px;
	}
	.result {
		margin-top: 12px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: 13px;
	}
	.result ul {
		margin: 6px 0 0;
		padding-left: 18px;
		max-height: 160px;
		overflow: auto;
	}
</style>
