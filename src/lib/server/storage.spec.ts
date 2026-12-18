import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCard } from '../model/factory.ts';
import { DEFAULT_SECTIONS } from '../model/sections.ts';
import type { Board } from '../model/types.ts';
import { ConflictError, NotFoundError, ValidationError } from './errors.ts';
import { Storage } from './storage.ts';

let root: string;
let storage: Storage;

beforeEach(async () => {
	root = await fs.mkdtemp(path.join(os.tmpdir(), 'gdd-storage-'));
	storage = new Storage(root);
});
afterEach(async () => {
	await fs.rm(root, { recursive: true, force: true });
});

const content = (b: Board) => ({
	title: b.title,
	fields: b.fields,
	cards: b.cards,
	edges: b.edges,
	outline: b.outline,
	viewport: b.viewport
});

describe('projects', () => {
	it('creates a project folder with one board per default section', async () => {
		const p = await storage.createProject('Game A');
		expect(p.slug).toBe('game-a');
		expect(p.sections.map((s) => s.id)).toEqual(DEFAULT_SECTIONS.map((s) => s.id));
		const files = (await fs.readdir(path.join(root, 'game-a', 'boards'))).sort();
		expect(files).toEqual(DEFAULT_SECTIONS.map((s) => `${s.id}.json`).sort());
		await expect(fs.stat(path.join(root, 'game-a', 'assets'))).resolves.toBeTruthy();
	});

	it('gives each project a unique slug', async () => {
		await storage.createProject('Game A');
		const second = await storage.createProject('Game A');
		expect(second.slug).toBe('game-a-2');
		expect((await storage.listProjects()).map((p) => p.slug).sort()).toEqual([
			'game-a',
			'game-a-2'
		]);
	});

	it('rejects empty names', async () => {
		await expect(storage.createProject('  ')).rejects.toBeInstanceOf(ValidationError);
	});

	it('renames and archives', async () => {
		await storage.createProject('Game A');
		const p = await storage.updateProject('game-a', { name: 'Renamed', archived: true });
		expect(p.name).toBe('Renamed');
		expect(p.archived).toBe(true);
		expect(p.slug).toBe('game-a'); // slug stays stable
	});

	it('duplicates with a new id and slug, without the export folder', async () => {
		const p = await storage.createProject('Game A');
		await fs.mkdir(path.join(root, 'game-a', 'export'));
		await fs.writeFile(path.join(root, 'game-a', 'export', 'GDD.md'), '# x');
		const copy = await storage.duplicateProject('game-a');
		expect(copy.slug).toBe('game-a-copy');
		expect(copy.name).toBe('Game A (copy)');
		expect(copy.id).not.toBe(p.id);
		await expect(fs.stat(path.join(root, 'game-a-copy', 'export'))).rejects.toThrow();
		expect((await storage.listBoards('game-a-copy')).length).toBe(9);
	});

	it('deletes a project', async () => {
		await storage.createProject('Game A');
		await storage.deleteProject('game-a');
		expect(await storage.listProjects()).toEqual([]);
		await expect(storage.getProject('game-a')).rejects.toBeInstanceOf(NotFoundError);
	});

	it('rejects path traversal in slugs and ids', async () => {
		await expect(storage.getProject('../etc')).rejects.toBeInstanceOf(ValidationError);
		await storage.createProject('Game A');
		await expect(storage.getBoard('game-a', '../../x')).rejects.toBeInstanceOf(ValidationError);
		await expect(storage.readAsset('game-a', '../project.json')).rejects.toBeInstanceOf(
			NotFoundError
		);
	});
});

describe('sections', () => {
	it('adds a custom section with its board, and removes it again', async () => {
		const p = await storage.createProject('Game A');
		const custom = {
			id: 's_narrative',
			title: 'Narrative',
			kind: 'custom' as const,
			icon: 'file-text',
			hidden: false
		};
		await storage.updateProject('game-a', { sections: [...p.sections, custom] });
		expect((await storage.getBoard('game-a', 's_narrative')).title).toBe('Narrative');

		await storage.updateProject('game-a', { sections: p.sections });
		await expect(storage.getBoard('game-a', 's_narrative')).rejects.toBeInstanceOf(NotFoundError);
	});

	it('refuses to delete default sections (they can only be hidden)', async () => {
		const p = await storage.createProject('Game A');
		await expect(
			storage.updateProject('game-a', { sections: p.sections.slice(1) })
		).rejects.toBeInstanceOf(ValidationError);
		const hidden = p.sections.map((s, i) => (i === 0 ? { ...s, hidden: true } : s));
		const updated = await storage.updateProject('game-a', { sections: hidden });
		expect(updated.sections[0].hidden).toBe(true);
	});
});

describe('boards', () => {
	it('saves content and bumps the revision', async () => {
		await storage.createProject('Game A');
		const b = await storage.getBoard('game-a', 'overview');
		const card = createCard('heading', 10, 20, { text: 'Hello' });
		const res = await storage.saveBoard(
			'game-a',
			'overview',
			{ ...content(b), cards: [card] },
			b.revision
		);
		expect(res.revision).toBe(1);
		const saved = await storage.getBoard('game-a', 'overview');
		expect(saved.cards).toEqual([card]);
		expect(saved.sectionId).toBe('overview');
	});

	it('rejects a stale revision with a conflict', async () => {
		await storage.createProject('Game A');
		const b = await storage.getBoard('game-a', 'overview');
		await storage.saveBoard('game-a', 'overview', content(b), 0);
		await expect(storage.saveBoard('game-a', 'overview', content(b), 0)).rejects.toBeInstanceOf(
			ConflictError
		);
	});

	it('serialises concurrent saves: exactly one of two same-revision saves wins', async () => {
		await storage.createProject('Game A');
		const b = await storage.getBoard('game-a', 'overview');
		const results = await Promise.allSettled([
			storage.saveBoard('game-a', 'overview', content(b), 0),
			storage.saveBoard('game-a', 'overview', content(b), 0)
		]);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect((await storage.getBoard('game-a', 'overview')).revision).toBe(1);
	});

	it('rejects malformed content', async () => {
		await storage.createProject('Game A');
		const b = await storage.getBoard('game-a', 'overview');
		await expect(
			storage.saveBoard('game-a', 'overview', { ...content(b), cards: [{ id: 'x' }] }, 0)
		).rejects.toBeInstanceOf(ValidationError);
	});

	it('leaves no temp files behind after writes', async () => {
		await storage.createProject('Game A');
		const b = await storage.getBoard('game-a', 'overview');
		await storage.saveBoard('game-a', 'overview', content(b), 0);
		const files = await fs.readdir(path.join(root, 'game-a', 'boards'));
		expect(files.some((f) => f.endsWith('.tmp'))).toBe(false);
	});

	it('creates and recursively deletes sub-boards', async () => {
		await storage.createProject('Game A');
		const hero = await storage.createSubBoard('game-a', 'characters', 'Hero');
		const weapons = await storage.createSubBoard('game-a', hero.id, 'Weapons');
		expect(weapons.sectionId).toBe('characters');
		expect(weapons.parentBoardId).toBe(hero.id);

		const deleted = await storage.deleteBoard('game-a', hero.id);
		expect(deleted.sort()).toEqual([hero.id, weapons.id].sort());
		expect((await storage.listBoards('game-a')).length).toBe(9);
	});

	it('refuses to delete a section root board directly', async () => {
		await storage.createProject('Game A');
		await expect(storage.deleteBoard('game-a', 'overview')).rejects.toBeInstanceOf(ValidationError);
	});
});

describe('assets', () => {
	const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

	it('stores by content hash and de-duplicates', async () => {
		await storage.createProject('Game A');
		const a = await storage.saveAsset('game-a', png, 'shot.PNG', 'image/png');
		const b = await storage.saveAsset('game-a', png, 'other-name.png', 'image/png');
		expect(a.src).toMatch(/^assets\/[a-f0-9]{16}\.png$/);
		expect(b.src).toBe(a.src);
		expect(a.kind).toBe('image');
		expect(await storage.listAssets('game-a')).toHaveLength(1);
		const read = await storage.readAsset('game-a', a.src.slice('assets/'.length));
		expect(read.mime).toBe('image/png');
		expect(new Uint8Array(read.bytes)).toEqual(png);
	});

	it('uses the MIME type when the name has no extension (clipboard paste)', async () => {
		await storage.createProject('Game A');
		const a = await storage.saveAsset('game-a', png, 'image', 'image/png');
		expect(a.src).toMatch(/\.png$/);
	});

	it('rejects unsupported types', async () => {
		await storage.createProject('Game A');
		await expect(storage.saveAsset('game-a', png, 'evil.html', 'text/html')).rejects.toBeInstanceOf(
			ValidationError
		);
	});

	it('sets a cover from an asset', async () => {
		await storage.createProject('Game A');
		const a = await storage.saveAsset('game-a', png, 'shot.png', 'image/png');
		const p = await storage.updateProject('game-a', { cover: a.src });
		expect(p.cover).toBe(a.src);
		await expect(
			storage.updateProject('game-a', { cover: '../../secret.png' })
		).rejects.toBeInstanceOf(ValidationError);
	});
});
