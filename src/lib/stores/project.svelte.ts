/** The open project: metadata, sections and the board tree (summaries). */
import { api, type BoardSummary } from '../api.ts';
import { newSectionId } from '../model/ids.ts';
import { CUSTOM_SECTION_ICON } from '../model/sections.ts';
import type { Project, Section } from '../model/types.ts';
import { toasts } from './toasts.svelte.ts';

class ProjectStore {
	project = $state<Project | null>(null);
	boards = $state<BoardSummary[]>([]);

	get slug() {
		return this.project?.slug ?? '';
	}
	get visibleSections() {
		return this.project?.sections.filter((s) => !s.hidden) ?? [];
	}
	get hiddenSections() {
		return this.project?.sections.filter((s) => s.hidden) ?? [];
	}

	async load(slug: string) {
		const [project, boards] = await Promise.all([api.getProject(slug), api.listBoards(slug)]);
		this.project = project;
		this.boards = boards;
	}

	async refreshBoards() {
		if (this.project) this.boards = await api.listBoards(this.project.slug);
	}

	section(id: string): Section | undefined {
		return this.project?.sections.find((s) => s.id === id);
	}

	board(id: string): BoardSummary | undefined {
		return this.boards.find((b) => b.id === id);
	}

	/** Display title: section boards use the section title. */
	boardTitle(id: string): string {
		return this.section(id)?.title ?? this.board(id)?.title ?? 'Board';
	}

	/** Chain of boards from the section root down to `boardId`. */
	boardPath(boardId: string): BoardSummary[] {
		const path: BoardSummary[] = [];
		let current = this.board(boardId);
		const seen: string[] = [];
		while (current && !seen.includes(current.id)) {
			seen.push(current.id);
			path.unshift(current);
			current = current.parentBoardId ? this.board(current.parentBoardId) : undefined;
		}
		return path;
	}

	childBoards(parentId: string): BoardSummary[] {
		return this.boards
			.filter((b) => b.parentBoardId === parentId)
			.sort((a, b) => a.title.localeCompare(b.title));
	}

	/** Update a board summary locally (e.g. after a sub-board is renamed or saved). */
	patchBoardSummary(id: string, patch: Partial<BoardSummary>) {
		const b = this.boards.find((x) => x.id === id);
		if (b) Object.assign(b, patch);
	}

	/* ------------------------------------------------------------ mutations ---- */

	/** Optimistically apply a change, then persist; roll back on failure. */
	private async patch(change: Partial<Pick<Project, 'name' | 'sections' | 'cover'>>) {
		if (!this.project) return;
		const before = $state.snapshot(this.project);
		Object.assign(this.project, change);
		try {
			const saved = await api.updateProject(this.project.slug, change);
			this.project.updatedAt = saved.updatedAt;
			if (change.sections) await this.refreshBoards();
		} catch (err) {
			this.project = before;
			toasts.error(err);
		}
	}

	rename(name: string) {
		if (name.trim() && name.trim() !== this.project?.name) void this.patch({ name: name.trim() });
	}

	setSections(sections: Section[]) {
		return this.patch({ sections });
	}

	updateSection(id: string, change: Partial<Pick<Section, 'title' | 'hidden' | 'icon'>>) {
		if (!this.project) return;
		return this.setSections(
			this.project.sections.map((s) => (s.id === id ? { ...s, ...change } : s))
		);
	}

	moveSection(id: string, toIndex: number) {
		if (!this.project) return;
		const list = [...this.project.sections];
		const from = list.findIndex((s) => s.id === id);
		if (from < 0) return;
		const [s] = list.splice(from, 1);
		list.splice(Math.max(0, Math.min(toIndex, list.length)), 0, s);
		return this.setSections(list);
	}

	async addSection(title = 'New section'): Promise<Section | null> {
		if (!this.project) return null;
		const section: Section = {
			id: newSectionId(),
			title,
			kind: 'custom',
			icon: CUSTOM_SECTION_ICON,
			hidden: false
		};
		await this.setSections([...this.project.sections, section]);
		return this.section(section.id) ?? null;
	}

	deleteSection(id: string) {
		if (!this.project) return;
		return this.setSections(this.project.sections.filter((s) => s.id !== id));
	}
}

export const projectStore = new ProjectStore();
