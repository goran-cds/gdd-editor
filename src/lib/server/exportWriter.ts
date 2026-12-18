/** Write an export to projects/<slug>/export/ or pack it as a zip. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { buildExport, type ExportMode, type ExportResult } from '../export/gdd.ts';
import type { Storage } from './storage.ts';

async function build(storage: Storage, slug: string, mode: ExportMode): Promise<ExportResult> {
	const [project, boards] = await Promise.all([storage.getProject(slug), storage.listBoards(slug)]);
	return buildExport({ project, boards }, mode);
}

/**
 * Replace projects/<slug>/export/ with a fresh export. Returns paths relative to the project
 * folder. Referenced assets that no longer exist are skipped.
 */
export async function writeExport(storage: Storage, slug: string, mode: ExportMode) {
	const result = await build(storage, slug, mode);
	const dir = path.join(storage.projectDir(slug), 'export');
	await fs.rm(dir, { recursive: true, force: true });
	const written: string[] = [];
	for (const f of result.files) {
		const full = path.join(dir, f.path);
		await fs.mkdir(path.dirname(full), { recursive: true });
		await fs.writeFile(full, f.content, 'utf8');
		written.push(`export/${f.path}`);
	}
	let copied = 0;
	for (const file of result.assets) {
		try {
			await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
			await fs.copyFile(path.join(storage.assetsDir(slug), file), path.join(dir, 'assets', file));
			copied++;
		} catch {
			// missing asset: leave the link, skip the file
		}
	}
	return { dir, files: written, assets: copied };
}

/** Zip with a single top-level folder named after the project. */
export async function zipExport(storage: Storage, slug: string, mode: ExportMode) {
	const result = await build(storage, slug, mode);
	const root = `${slug}-gdd`;
	const entries: Zippable = {};
	for (const f of result.files) entries[`${root}/${f.path}`] = strToU8(f.content);
	for (const file of result.assets) {
		try {
			const { bytes } = await storage.readAsset(slug, file);
			// Images and audio are already compressed.
			entries[`${root}/assets/${file}`] = [new Uint8Array(bytes), { level: 0 }];
		} catch {
			// skip missing assets
		}
	}
	return {
		name: `${root}${mode === 'multi' ? '-sections' : ''}.zip`,
		bytes: zipSync(entries, { level: 6 })
	};
}

export function parseMode(value: unknown): ExportMode {
	return value === 'multi' ? 'multi' : 'single';
}
