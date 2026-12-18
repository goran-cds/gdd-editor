/**
 * File-based storage for GDD projects.
 *
 *   <root>/<slug>/project.json
 *   <root>/<slug>/boards/<boardId>.json
 *   <root>/<slug>/assets/<sha256-16>.<ext>
 *   <root>/<slug>/export/…            (generated, see exportWriter)
 *
 * Every write is atomic (temp file + rename) and per-file operations are serialised with an
 * in-process lock, so concurrent autosaves can't interleave.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createBoard, createProject, nowIso } from '../model/factory.ts';
import { isSafeId, newProjectId, randomId } from '../model/ids.ts';
import { migrateBoard, migrateProject } from '../model/migrate.ts';
import { slugify, uniqueSlug } from '../model/slug.ts';
import type { Board, Project, ProjectSummary, Section } from '../model/types.ts';
import { InvalidDataError, validateBoardContent, validateSections } from '../model/validate.ts';
import { ASSET_FILE, MAX_ASSET_BYTES, assetExtension, assetMime } from './assets.ts';
import { ConflictError, NotFoundError, ValidationError } from './errors.ts';

export interface ProjectPatch {
	name?: unknown;
	archived?: unknown;
	cover?: unknown;
	sections?: unknown;
}

export interface BoardSummary {
	id: string;
	title: string;
	sectionId: string;
	parentBoardId: string | null;
	cardCount: number;
}

const exists = (p: string) =>
	fs.access(p).then(
		() => true,
		() => false
	);

function isMissing(err: unknown) {
	return (err as NodeJS.ErrnoException)?.code === 'ENOENT';
}

export class Storage {
	private locks = new Map<string, Promise<unknown>>();

	constructor(readonly root: string) {}

	/* ------------------------------------------------------------ helpers ---- */

	/** Run `fn` exclusively for `key` (a file path). */
	private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
		const prev = this.locks.get(key) ?? Promise.resolve();
		const run = prev.then(fn, fn);
		const settled = run.catch(() => undefined);
		this.locks.set(key, settled);
		try {
			return await run;
		} finally {
			if (this.locks.get(key) === settled) this.locks.delete(key);
		}
	}

	private safe(id: unknown, what: string): string {
		if (!isSafeId(id)) throw new ValidationError(`Invalid ${what}`);
		return id;
	}

	projectDir(slug: string) {
		return path.join(this.root, this.safe(slug, 'project slug'));
	}
	private projectFile(slug: string) {
		return path.join(this.projectDir(slug), 'project.json');
	}
	private boardsDir(slug: string) {
		return path.join(this.projectDir(slug), 'boards');
	}
	private boardFile(slug: string, boardId: string) {
		return path.join(this.boardsDir(slug), `${this.safe(boardId, 'board id')}.json`);
	}
	assetsDir(slug: string) {
		return path.join(this.projectDir(slug), 'assets');
	}

	private async writeJsonAtomic(file: string, data: unknown) {
		await fs.mkdir(path.dirname(file), { recursive: true });
		const tmp = `${file}.${randomId('w', 6)}.tmp`;
		await fs.writeFile(tmp, JSON.stringify(data, null, '\t') + '\n', 'utf8');
		await fs.rename(tmp, file);
	}

	private async readJson(file: string, what: string): Promise<unknown> {
		try {
			return JSON.parse(await fs.readFile(file, 'utf8'));
		} catch (err) {
			if (isMissing(err)) throw new NotFoundError(`${what} not found`);
			throw err;
		}
	}

	/* ----------------------------------------------------------- projects ---- */

	async listProjects(): Promise<ProjectSummary[]> {
		await fs.mkdir(this.root, { recursive: true });
		const entries = await fs.readdir(this.root, { withFileTypes: true });
		const out: ProjectSummary[] = [];
		for (const e of entries) {
			if (!e.isDirectory() || !isSafeId(e.name)) continue;
			try {
				const p = await this.getProject(e.name);
				out.push({
					id: p.id,
					slug: p.slug,
					name: p.name,
					createdAt: p.createdAt,
					updatedAt: p.updatedAt,
					archived: p.archived,
					cover: p.cover,
					sectionCount: p.sections.filter((s) => !s.hidden).length
				});
			} catch {
				// Not a project folder (or unreadable) — skip it.
			}
		}
		return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	}

	async getProject(slug: string): Promise<Project> {
		const p = migrateProject(await this.readJson(this.projectFile(slug), 'Project'));
		p.slug = slug; // folder name is the source of truth
		return p;
	}

	private async takenSlugs(): Promise<string[]> {
		await fs.mkdir(this.root, { recursive: true });
		return (await fs.readdir(this.root, { withFileTypes: true }))
			.filter((e) => e.isDirectory())
			.map((e) => e.name);
	}

	async createProject(name: unknown): Promise<Project> {
		if (typeof name !== 'string' || !name.trim()) throw new ValidationError('Name is required');
		return this.withLock(this.root, async () => {
			const slug = uniqueSlug(slugify(name), await this.takenSlugs());
			const project = createProject(name.trim().slice(0, 120), slug);
			for (const s of project.sections) {
				await this.writeJsonAtomic(
					this.boardFile(slug, s.id),
					createBoard({ id: s.id, title: s.title, sectionId: s.id })
				);
			}
			await fs.mkdir(this.assetsDir(slug), { recursive: true });
			await this.writeJsonAtomic(this.projectFile(slug), project);
			return project;
		});
	}

	async updateProject(slug: string, patch: ProjectPatch): Promise<Project> {
		return this.withLock(this.projectFile(slug), async () => {
			const project = await this.getProject(slug);

			if (patch.name !== undefined) {
				if (typeof patch.name !== 'string' || !patch.name.trim())
					throw new ValidationError('Name is required');
				project.name = patch.name.trim().slice(0, 120);
			}
			if (patch.archived !== undefined) project.archived = patch.archived === true;
			if (patch.cover !== undefined) {
				if (patch.cover === null) project.cover = null;
				else if (
					typeof patch.cover === 'string' &&
					ASSET_FILE.test(patch.cover.replace(/^assets\//, ''))
				)
					project.cover = `assets/${patch.cover.replace(/^assets\//, '')}`;
				else throw new ValidationError('Invalid cover');
			}
			if (patch.sections !== undefined) {
				let next: Section[];
				try {
					next = validateSections(patch.sections);
				} catch (e) {
					if (e instanceof InvalidDataError) throw new ValidationError(e.message);
					throw e;
				}
				await this.applySectionChanges(slug, project.sections, next);
				project.sections = next;
			}

			project.updatedAt = nowIso();
			await this.writeJsonAtomic(this.projectFile(slug), project);
			return project;
		});
	}

	/** Create boards for new sections, delete board trees of removed custom sections. */
	private async applySectionChanges(slug: string, prev: Section[], next: Section[]) {
		const nextIds = new Set(next.map((s) => s.id));
		const prevIds = new Set(prev.map((s) => s.id));
		for (const s of prev) {
			if (nextIds.has(s.id)) continue;
			if (s.kind !== 'custom')
				throw new ValidationError(`Default section "${s.title}" can be hidden but not deleted`);
		}
		for (const s of next) {
			if (prevIds.has(s.id)) continue;
			if (s.kind !== 'custom') throw new ValidationError('Only custom sections can be added');
			const file = this.boardFile(slug, s.id);
			if (!(await exists(file)))
				await this.writeJsonAtomic(
					file,
					createBoard({ id: s.id, title: s.title, sectionId: s.id })
				);
		}
		const boards = await this.listBoardsRaw(slug);
		for (const b of boards) {
			if (!nextIds.has(b.sectionId)) await fs.rm(this.boardFile(slug, b.id), { force: true });
		}
	}

	async deleteProject(slug: string): Promise<void> {
		const dir = this.projectDir(slug);
		if (!(await exists(path.join(dir, 'project.json'))))
			throw new NotFoundError('Project not found');
		await fs.rm(dir, { recursive: true, force: true });
	}

	async duplicateProject(slug: string, name?: unknown): Promise<Project> {
		const source = await this.getProject(slug);
		return this.withLock(this.root, async () => {
			const newName =
				typeof name === 'string' && name.trim() ? name.trim() : `${source.name} (copy)`;
			const newSlug = uniqueSlug(slugify(newName), await this.takenSlugs());
			await fs.cp(this.projectDir(slug), this.projectDir(newSlug), {
				recursive: true,
				filter: (src) => {
					const rel = path.relative(this.projectDir(slug), src);
					return rel !== 'export' && !rel.startsWith(`export${path.sep}`) && !src.endsWith('.tmp');
				}
			});
			const now = nowIso();
			const copy: Project = {
				...source,
				id: newProjectId(),
				slug: newSlug,
				name: newName.slice(0, 120),
				createdAt: now,
				updatedAt: now,
				archived: false
			};
			await this.writeJsonAtomic(this.projectFile(newSlug), copy);
			return copy;
		});
	}

	private async touchProject(slug: string) {
		await this.withLock(this.projectFile(slug), async () => {
			const p = await this.getProject(slug);
			p.updatedAt = nowIso();
			await this.writeJsonAtomic(this.projectFile(slug), p);
		});
	}

	/* ------------------------------------------------------------- boards ---- */

	private async listBoardsRaw(slug: string): Promise<Board[]> {
		let files: string[];
		try {
			files = await fs.readdir(this.boardsDir(slug));
		} catch (err) {
			if (isMissing(err)) throw new NotFoundError('Project not found');
			throw err;
		}
		const boards: Board[] = [];
		for (const f of files) {
			const id = f.replace(/\.json$/, '');
			if (!f.endsWith('.json') || !isSafeId(id)) continue;
			boards.push(await this.getBoard(slug, id));
		}
		return boards;
	}

	/** All boards of a project (used by export and search). */
	async listBoards(slug: string): Promise<Board[]> {
		await this.getProject(slug); // 404 if missing
		return this.listBoardsRaw(slug);
	}

	async listBoardSummaries(slug: string): Promise<BoardSummary[]> {
		return (await this.listBoards(slug)).map((b) => ({
			id: b.id,
			title: b.title,
			sectionId: b.sectionId,
			parentBoardId: b.parentBoardId,
			cardCount: b.cards.length
		}));
	}

	async getBoard(slug: string, boardId: string): Promise<Board> {
		const b = migrateBoard(await this.readJson(this.boardFile(slug, boardId), 'Board'));
		b.id = boardId;
		return b;
	}

	/**
	 * Save the editable content of a board. `baseRevision` must equal the revision on disk,
	 * otherwise someone else (another tab) saved in between → ConflictError.
	 */
	async saveBoard(
		slug: string,
		boardId: string,
		content: unknown,
		baseRevision: unknown
	): Promise<{ revision: number }> {
		let valid;
		try {
			valid = validateBoardContent(content);
		} catch (e) {
			if (e instanceof InvalidDataError) throw new ValidationError(e.message);
			throw e;
		}
		const result = await this.withLock(this.boardFile(slug, boardId), async () => {
			const current = await this.getBoard(slug, boardId);
			if (baseRevision !== current.revision) {
				throw new ConflictError('Board was changed elsewhere', { revision: current.revision });
			}
			const next: Board = {
				...current,
				title: valid.title,
				fields: valid.fields,
				cards: valid.cards,
				edges: valid.edges,
				outline: valid.outline,
				viewport: valid.viewport ?? current.viewport,
				revision: current.revision + 1
			};
			await this.writeJsonAtomic(this.boardFile(slug, boardId), next);
			return { revision: next.revision };
		});
		await this.touchProject(slug);
		return result;
	}

	async createSubBoard(slug: string, parentBoardId: unknown, title: unknown): Promise<Board> {
		const parent = await this.getBoard(slug, this.safe(parentBoardId, 'parent board id'));
		const board = createBoard({
			title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'New board',
			sectionId: parent.sectionId,
			parentBoardId: parent.id
		});
		await this.writeJsonAtomic(this.boardFile(slug, board.id), board);
		await this.touchProject(slug);
		return board;
	}

	/** Delete a sub-board and every board nested below it. Section root boards can't be deleted. */
	async deleteBoard(slug: string, boardId: string): Promise<string[]> {
		const project = await this.getProject(slug);
		if (project.sections.some((s) => s.id === boardId))
			throw new ValidationError('Section boards are removed by deleting the section');
		const boards = await this.listBoardsRaw(slug);
		if (!boards.some((b) => b.id === boardId)) throw new NotFoundError('Board not found');

		const doomed = new Set([boardId]);
		let grew = true;
		while (grew) {
			grew = false;
			for (const b of boards)
				if (b.parentBoardId && doomed.has(b.parentBoardId) && !doomed.has(b.id)) {
					doomed.add(b.id);
					grew = true;
				}
		}
		for (const id of doomed) await fs.rm(this.boardFile(slug, id), { force: true });
		await this.touchProject(slug);
		return [...doomed];
	}

	/* ------------------------------------------------------------- assets ---- */

	/** Store an uploaded file; identical content maps to the same file. Returns "assets/<file>". */
	async saveAsset(
		slug: string,
		bytes: Uint8Array,
		fileName: string,
		mime: string
	): Promise<{ src: string; kind: 'image' | 'audio' }> {
		await this.getProject(slug);
		if (bytes.byteLength === 0) throw new ValidationError('Empty file');
		if (bytes.byteLength > MAX_ASSET_BYTES) throw new ValidationError('File is larger than 25 MB');
		const ext = assetExtension(fileName, mime);
		if (!ext) throw new ValidationError('Unsupported file type (images and audio only)');
		const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
		const file = `${hash}.${ext}`;
		const full = path.join(this.assetsDir(slug), file);
		if (!(await exists(full))) {
			await fs.mkdir(this.assetsDir(slug), { recursive: true });
			const tmp = `${full}.${randomId('w', 6)}.tmp`;
			await fs.writeFile(tmp, bytes);
			await fs.rename(tmp, full);
		}
		const kind = assetMime(file).startsWith('audio/') ? 'audio' : 'image';
		return { src: `assets/${file}`, kind };
	}

	async readAsset(slug: string, file: string): Promise<{ bytes: Buffer; mime: string }> {
		if (!ASSET_FILE.test(file)) throw new NotFoundError('Asset not found');
		try {
			const bytes = await fs.readFile(path.join(this.assetsDir(slug), file));
			return { bytes, mime: assetMime(file) };
		} catch (err) {
			if (isMissing(err)) throw new NotFoundError('Asset not found');
			throw err;
		}
	}

	async listAssets(slug: string): Promise<string[]> {
		try {
			return (await fs.readdir(this.assetsDir(slug))).filter((f) => ASSET_FILE.test(f)).sort();
		} catch (err) {
			if (isMissing(err)) return [];
			throw err;
		}
	}
}
