/**
 * Focus an element as soon as it can take focus. Svelte Flow keeps new nodes hidden until
 * they are measured, and hidden elements can't be focused, so retry for a few frames.
 */
export function focusWhenVisible(
	el: HTMLElement,
	focus: () => void = () => el.focus(),
	frames = 30
) {
	let n = 0;
	const attempt = () => {
		if (!el.isConnected) return;
		focus();
		if (el.contains(document.activeElement) || ++n >= frames) return;
		requestAnimationFrame(attempt);
	};
	attempt();
}
