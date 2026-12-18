/** Typed browser client for the local API (src/routes/api). */
import type { Board, BoardContent, Project, ProjectSummary, Viewport } from './model/types.ts';
import type { SearchHit } from './server/search.ts';

export type { SearchHit };

export interface BoardSummary {
	id: string;
	title: string;
	sectionId: string;
	parentBoardId: string | null;
	cardCount: number;
}

export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly data: Record<string, unknown> = {}
	) {
		super(message);
	}
}

async function request<T>(method: string, url: string, payload?: unknown): Promise<T> {
	const init: RequestInit = { method };
	// Every mutating request is JSON (DELETE gets an empty object). Browsers can't send these
	// cross-site without a CORS preflight, and SvelteKit's form-CSRF check doesn't apply to them.
	if (method !== 'GET') {
		init.body = JSON.stringify(payload ?? {});
		init.headers = { 'content-type': 'application/json' };
	}
	let res: Response;
	try {
		res = await fetch(url, init);
	} catch {
		throw new ApiError(0, 'Cannot reach the local server. Is it still running?');
	}
	if (res.status === 204) return undefined as T;
	const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
	if (!res.ok) {
		const message = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
		throw new ApiError(res.status, message, data);
	}
	return data as T;
}

const p = (slug: string) => `/api/projects/${encodeURIComponent(slug)}`;

export const api = {
	listProjects: () => request<ProjectSummary[]>('GET', '/api/projects'),
	createProject: (name: string) => request<Project>('POST', '/api/projects', { name }),
	getProject: (slug: string) => request<Project>('GET', p(slug)),
	updateProject: (
		slug: string,
		patch: Partial<Pick<Project, 'name' | 'archived' | 'cover' | 'sections'>>
	) => request<Project>('PATCH', p(slug), patch),
	deleteProject: (slug: string) => request<void>('DELETE', p(slug)),
	duplicateProject: (slug: string, name?: string) =>
		request<Project>('POST', `${p(slug)}/duplicate`, name ? { name } : {}),

	listBoards: (slug: string) => request<BoardSummary[]>('GET', `${p(slug)}/boards`),
	listFullBoards: (slug: string) => request<Board[]>('GET', `${p(slug)}/boards?full=1`),
	writeExport: (slug: string, mode: 'single' | 'multi') =>
		request<{ dir: string; files: string[]; assets: number }>('POST', `${p(slug)}/export`, {
			mode
		}),
	getBoard: (slug: string, boardId: string) =>
		request<Board>('GET', `${p(slug)}/boards/${encodeURIComponent(boardId)}`),
	saveBoard: (
		slug: string,
		boardId: string,
		baseRevision: number,
		board: BoardContent & { viewport?: Viewport }
	) =>
		request<{ revision: number }>('PUT', `${p(slug)}/boards/${encodeURIComponent(boardId)}`, {
			baseRevision,
			board
		}),
	createSubBoard: (slug: string, parentBoardId: string, title: string) =>
		request<Board>('POST', `${p(slug)}/boards`, { parentBoardId, title }),
	deleteBoard: (slug: string, boardId: string) =>
		request<{ deleted: string[] }>('DELETE', `${p(slug)}/boards/${encodeURIComponent(boardId)}`),

	search: (slug: string, q: string) =>
		request<SearchHit[]>('GET', `${p(slug)}/search?q=${encodeURIComponent(q)}`),

	listAssets: (slug: string) => request<string[]>('GET', `${p(slug)}/assets`),
	uploadAsset: async (slug: string, file: Blob, name = (file as File).name || 'file') => {
		let res: Response;
		try {
			res = await fetch(`${p(slug)}/assets?name=${encodeURIComponent(name)}`, {
				method: 'POST',
				headers: { 'content-type': file.type || 'application/octet-stream' },
				body: file
			});
		} catch {
			throw new ApiError(0, 'Cannot reach the local server. Is it still running?');
		}
		const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
		if (!res.ok)
			throw new ApiError(
				res.status,
				typeof data.error === 'string' ? data.error : `Upload failed (${res.status})`,
				data
			);
		return data as { src: string; kind: 'image' | 'audio' };
	}
};

export function exportZipUrl(slug: string, mode: 'single' | 'multi') {
	return `${p(slug)}/export.zip?mode=${mode}`;
}

/** URL for a stored asset path such as "assets/3fa9….png". */
export function assetUrl(slug: string, src: string): string {
	return `${p(slug)}/assets/${encodeURIComponent(src.replace(/^assets\//, ''))}`;
}
