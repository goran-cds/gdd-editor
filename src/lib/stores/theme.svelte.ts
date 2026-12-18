/** Theme preference store. 'system' follows the OS; the resolved theme is written to <html data-theme>. */

export type ThemePref = 'light' | 'dark' | 'system';
const KEY = 'gdd-theme';

function resolve(pref: ThemePref): 'light' | 'dark' {
	if (pref !== 'system') return pref;
	return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
		? 'dark'
		: 'light';
}

class ThemeStore {
	pref = $state<ThemePref>('system');
	resolved = $state<'light' | 'dark'>('light');

	/** Call once on the client (from the root layout). */
	init() {
		const saved = localStorage.getItem(KEY) as ThemePref | null;
		this.pref = saved === 'light' || saved === 'dark' ? saved : 'system';
		this.apply();
		matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
			if (this.pref === 'system') this.apply();
		});
	}

	set(pref: ThemePref) {
		this.pref = pref;
		localStorage.setItem(KEY, pref);
		this.apply();
	}

	/** Cycle system → light → dark → system. */
	cycle() {
		this.set(this.pref === 'system' ? 'light' : this.pref === 'light' ? 'dark' : 'system');
	}

	private apply() {
		this.resolved = resolve(this.pref);
		document.documentElement.dataset.theme = this.resolved;
	}
}

export const theme = new ThemeStore();
