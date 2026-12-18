import type { Component } from 'svelte';

export interface MenuItem {
	label: string;
	icon?: Component<{ size?: number }>;
	shortcut?: string;
	danger?: boolean;
	disabled?: boolean;
	/** Visual separator above this item. */
	separator?: boolean;
	onselect: () => void;
}
