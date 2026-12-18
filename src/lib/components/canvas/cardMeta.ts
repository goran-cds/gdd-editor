import {
	AudioLines,
	Columns3,
	Heading,
	Image,
	LayoutGrid,
	Link,
	ListChecks,
	Palette,
	StickyNote,
	Table
} from '@lucide/svelte';
import type { CardType } from '#lib/model/types.ts';

export interface CardMeta {
	label: string;
	icon: typeof StickyNote;
	/** Which dimensions the user can resize. Height of 'width' cards follows their content. */
	resize: 'width' | 'both' | 'none';
	minW: number;
	minH: number;
	/** Double-click enters text editing. */
	editable: boolean;
	shortcut?: string;
}

export const CARD_META: Record<CardType, CardMeta> = {
	note: {
		label: 'Note',
		icon: StickyNote,
		resize: 'width',
		minW: 140,
		minH: 40,
		editable: true,
		shortcut: 'N'
	},
	heading: {
		label: 'Heading',
		icon: Heading,
		resize: 'width',
		minW: 120,
		minH: 40,
		editable: true,
		shortcut: 'H'
	},
	checklist: {
		label: 'Checklist',
		icon: ListChecks,
		resize: 'width',
		minW: 160,
		minH: 60,
		editable: true
	},
	table: { label: 'Table', icon: Table, resize: 'width', minW: 220, minH: 80, editable: true },
	image: { label: 'Image', icon: Image, resize: 'both', minW: 80, minH: 60, editable: true },
	audio: { label: 'Audio', icon: AudioLines, resize: 'width', minW: 200, minH: 60, editable: true },
	link: { label: 'Link', icon: Link, resize: 'width', minW: 160, minH: 50, editable: true },
	swatch: { label: 'Colors', icon: Palette, resize: 'width', minW: 140, minH: 60, editable: true },
	column: {
		label: 'Column',
		icon: Columns3,
		resize: 'width',
		minW: 200,
		minH: 120,
		editable: true
	},
	board: { label: 'Board', icon: LayoutGrid, resize: 'none', minW: 160, minH: 120, editable: false }
};

export const CARD_COLOR_VALUES: Record<string, string> = {
	red: 'var(--tag-red)',
	orange: 'var(--tag-orange)',
	yellow: 'var(--tag-yellow)',
	green: 'var(--tag-green)',
	blue: 'var(--tag-blue)',
	purple: 'var(--tag-purple)',
	gray: 'var(--tag-gray)'
};
