/** UI state shared between the project shell (top bar) and the board editor. */

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error' | 'conflict';
export type RightPanel = 'brief' | 'outline' | 'preview';

const PANELS_KEY = 'gdd-panels';

class EditorUi {
	saveStatus = $state<SaveStatus>('saved');
	saveError = $state<string | null>(null);

	/** Which tab of the right dock is open (null = dock closed). */
	rightPanel = $state<RightPanel | null>('brief');
	searchOpen = $state(false);
	exportOpen = $state(false);
	shortcutsOpen = $state(false);

	/** Card id to select and centre after navigating to a board (set by search / outline). */
	focusCardId = $state<string | null>(null);
	/** Brief field to scroll to and highlight (set by search). */
	focusFieldKey = $state<string | null>(null);

	init() {
		try {
			const saved = JSON.parse(localStorage.getItem(PANELS_KEY) ?? '{}') as {
				rightPanel?: unknown;
			};
			if (
				saved.rightPanel === null ||
				['brief', 'outline', 'preview'].includes(saved.rightPanel as string)
			)
				this.rightPanel = saved.rightPanel as RightPanel | null;
		} catch {
			// ignore corrupt settings
		}
	}

	/** Open `panel`, or close the dock if it is already showing it. */
	toggle(panel: RightPanel) {
		this.rightPanel = this.rightPanel === panel ? null : panel;
		localStorage.setItem(PANELS_KEY, JSON.stringify({ rightPanel: this.rightPanel }));
	}

	close() {
		this.rightPanel = null;
		localStorage.setItem(PANELS_KEY, JSON.stringify({ rightPanel: null }));
	}
}

export const editorUi = new EditorUi();
