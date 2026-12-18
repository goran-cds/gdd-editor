<script lang="ts">
	import { goto } from '$app/navigation';
	import favicon from '#lib/assets/favicon.svg';
	import { ChevronRight, Plus } from '@lucide/svelte';
	import { api, assetUrl } from '#lib/api.ts';
	import ProjectCard, { type ProjectAction } from '#lib/components/home/ProjectCard.svelte';
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import type { ProjectSummary } from '#lib/model/types.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let projects = $state<ProjectSummary[] | null>(null);
	let showArchived = $state(false);

	const active = $derived(projects?.filter((p) => !p.archived) ?? []);
	const archived = $derived(projects?.filter((p) => p.archived) ?? []);

	async function load() {
		try {
			projects = await api.listProjects();
		} catch (e) {
			projects = [];
			toasts.error(e);
		}
	}
	void load();

	/* ------------------------------------------------------------ dialogs ---- */

	let createOpen = $state(false);
	let createName = $state('');
	let busy = $state(false);

	async function create(e: SubmitEvent) {
		e.preventDefault();
		if (!createName.trim() || busy) return;
		busy = true;
		try {
			const p = await api.createProject(createName);
			createOpen = false;
			await goto(`/p/${p.slug}`);
		} catch (err) {
			toasts.error(err);
		} finally {
			busy = false;
		}
	}

	let target = $state<ProjectSummary | null>(null);
	let renameOpen = $state(false);
	let renameValue = $state('');
	let deleteOpen = $state(false);
	let deleteConfirm = $state('');
	let coverOpen = $state(false);
	let coverAssets = $state<string[] | null>(null);

	async function rename(e: SubmitEvent) {
		e.preventDefault();
		if (!target || !renameValue.trim()) return;
		try {
			await api.updateProject(target.slug, { name: renameValue });
			renameOpen = false;
			await load();
		} catch (err) {
			toasts.error(err);
		}
	}

	async function remove() {
		if (!target || deleteConfirm.trim() !== target.name) return;
		try {
			await api.deleteProject(target.slug);
			deleteOpen = false;
			toasts.show(`Deleted “${target.name}”`);
			await load();
		} catch (err) {
			toasts.error(err);
		}
	}

	async function setCover(src: string | null) {
		if (!target) return;
		try {
			await api.updateProject(target.slug, { cover: src });
			coverOpen = false;
			await load();
		} catch (err) {
			toasts.error(err);
		}
	}

	async function onaction(action: ProjectAction, project: ProjectSummary) {
		target = project;
		try {
			switch (action) {
				case 'rename':
					renameValue = project.name;
					renameOpen = true;
					break;
				case 'delete':
					deleteConfirm = '';
					deleteOpen = true;
					break;
				case 'duplicate': {
					const copy = await api.duplicateProject(project.slug);
					toasts.show(`Created “${copy.name}”`, 'success');
					await load();
					break;
				}
				case 'archive':
					await api.updateProject(project.slug, { archived: !project.archived });
					await load();
					break;
				case 'cover':
					coverAssets = null;
					coverOpen = true;
					coverAssets = (await api.listAssets(project.slug)).filter(
						(f) => !/\.(mp3|ogg|oga|wav|flac|m4a)$/.test(f)
					);
					break;
			}
		} catch (err) {
			toasts.error(err);
		}
	}
</script>

<header class="topbar">
	<a href="/" class="brand">
		<img class="logo" src={favicon} alt="" />
		GDD Editor
	</a>
	<ThemeToggle />
</header>

<main>
	<div class="heading">
		<div>
			<h1>Game projects</h1>
			<p class="muted">Each project is one game design document.</p>
		</div>
		<button
			class="btn primary"
			type="button"
			onclick={() => {
				createName = '';
				createOpen = true;
			}}
		>
			<Plus size={16} /> New game
		</button>
	</div>

	{#if projects === null}
		<p class="muted">Loading…</p>
	{:else if projects.length === 0}
		<div class="empty">
			<h2>No games yet</h2>
			<p class="muted">
				Create your first project to start a design document with boards for overview, core loop,
				mechanics, controls and more.
			</p>
			<button class="btn primary" type="button" onclick={() => (createOpen = true)}>
				<Plus size={16} /> New game
			</button>
		</div>
	{:else}
		<div class="grid">
			{#each active as project (project.slug)}
				<ProjectCard {project} {onaction} />
			{/each}
		</div>

		{#if archived.length}
			<button class="archived-toggle" type="button" onclick={() => (showArchived = !showArchived)}>
				<span class="chev" class:open={showArchived}><ChevronRight size={16} /></span>
				Archived ({archived.length})
			</button>
			{#if showArchived}
				<div class="grid">
					{#each archived as project (project.slug)}
						<ProjectCard {project} {onaction} />
					{/each}
				</div>
			{/if}
		{/if}
	{/if}
</main>

<Modal bind:open={createOpen} title="New game">
	<form id="create-form" onsubmit={create}>
		<label class="field">
			<span>Name</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="input" bind:value={createName} placeholder="Game A" autofocus maxlength="120" />
		</label>
	</form>
	{#snippet actions()}
		<button class="btn" type="button" onclick={() => (createOpen = false)}>Cancel</button>
		<button
			class="btn primary"
			type="submit"
			form="create-form"
			disabled={!createName.trim() || busy}
		>
			Create
		</button>
	{/snippet}
</Modal>

<Modal bind:open={renameOpen} title="Rename project">
	<form id="rename-form" onsubmit={rename}>
		<label class="field">
			<span>Name</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="input" bind:value={renameValue} autofocus maxlength="120" />
		</label>
		<p class="muted small">The folder name on disk stays the same.</p>
	</form>
	{#snippet actions()}
		<button class="btn" type="button" onclick={() => (renameOpen = false)}>Cancel</button>
		<button class="btn primary" type="submit" form="rename-form" disabled={!renameValue.trim()}>
			Rename
		</button>
	{/snippet}
</Modal>

<Modal bind:open={deleteOpen} title="Delete project">
	<p>
		This permanently deletes <strong>{target?.name}</strong> and its folder
		<code>projects/{target?.slug}/</code>, including all images. This can't be undone.
	</p>
	<label class="field">
		<span>Type the project name to confirm</span>
		<input class="input" bind:value={deleteConfirm} placeholder={target?.name} />
	</label>
	{#snippet actions()}
		<button class="btn" type="button" onclick={() => (deleteOpen = false)}>Cancel</button>
		<button
			class="btn danger"
			type="button"
			disabled={deleteConfirm.trim() !== target?.name}
			onclick={remove}
		>
			Delete forever
		</button>
	{/snippet}
</Modal>

<Modal bind:open={coverOpen} title="Cover image" width="620px">
	{#if coverAssets === null}
		<p class="muted">Loading images…</p>
	{:else if coverAssets.length === 0}
		<p class="muted">
			This project has no images yet. Add an image card to any board, then pick it here.
		</p>
	{:else if target}
		<div class="asset-grid">
			{#each coverAssets as file (file)}
				<button
					type="button"
					class="asset"
					class:selected={target.cover === `assets/${file}`}
					onclick={() => setCover(`assets/${file}`)}
				>
					<img src={assetUrl(target.slug, file)} alt="" loading="lazy" />
				</button>
			{/each}
		</div>
	{/if}
	{#snippet actions()}
		{#if target?.cover}
			<button class="btn" type="button" onclick={() => setCover(null)}>Remove cover</button>
		{/if}
		<button class="btn" type="button" onclick={() => (coverOpen = false)}>Close</button>
	{/snippet}
</Modal>

<style>
	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: var(--topbar-h);
		padding: 0 16px;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		font-weight: 700;
		color: var(--text);
		text-decoration: none;
	}
	.logo {
		width: 22px;
		height: 22px;
	}
	main {
		max-width: 1180px;
		margin: 0 auto;
		padding: 32px 24px 64px;
	}
	.heading {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 24px;
	}
	.heading h1 {
		font-size: 24px;
		margin-bottom: 4px;
	}
	.heading p {
		margin: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: 18px;
	}
	.empty {
		max-width: 440px;
		margin: 64px auto;
		text-align: center;
	}
	.archived-toggle {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 32px 0 14px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-muted);
		font-weight: 600;
		cursor: pointer;
	}
	.chev {
		display: inline-flex;
		transition: transform 0.15s;
	}
	.chev.open {
		transform: rotate(90deg);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-weight: 500;
	}
	.small {
		font-size: 12px;
		margin: 8px 0 0;
	}
	code {
		font-family: var(--font-mono);
		font-size: 12px;
		background: var(--surface-2);
		padding: 1px 4px;
		border-radius: 3px;
	}
	.asset-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
		gap: 10px;
		max-height: 50vh;
		overflow: auto;
	}
	.asset {
		aspect-ratio: 1;
		padding: 0;
		border: 2px solid transparent;
		border-radius: var(--radius);
		background: var(--surface-2);
		overflow: hidden;
		cursor: pointer;
	}
	.asset.selected {
		border-color: var(--accent);
	}
	.asset img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
