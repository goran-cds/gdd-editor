/** UI state shared between the project shell (top bar) and the board editor. */

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error' | 'conflict';

const PANELS_KEY = 'gdd-panels';

class EditorUi {
	saveStatus = $state<SaveStatus>('saved');
	saveError = $state<string | null>(null);

	briefOpen = $state(true);
	previewOpen = $state(false);
	outlineOpen = $state(false);
	searchOpen = $state(false);
	exportOpen = $state(false);
	shortcutsOpen = $state(false);

	/** Card id to select and centre after navigating to a board (set by search / outline). */
	focusCardId = $state<string | null>(null);

	init() {
		try {
			const saved = JSON.parse(localStorage.getItem(PANELS_KEY) ?? '{}') as Record<string, boolean>;
			this.briefOpen = saved.briefOpen ?? true;
			this.previewOpen = saved.previewOpen ?? false;
			this.outlineOpen = saved.outlineOpen ?? false;
		} catch {
			// ignore corrupt settings
		}
	}

	persist() {
		localStorage.setItem(
			PANELS_KEY,
			JSON.stringify({
				briefOpen: this.briefOpen,
				previewOpen: this.previewOpen,
				outlineOpen: this.outlineOpen
			})
		);
	}

	toggle(panel: 'briefOpen' | 'previewOpen' | 'outlineOpen') {
		this[panel] = !this[panel];
		this.persist();
	}
}

export const editorUi = new EditorUi();
