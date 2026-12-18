/**
 * Snapshot-based undo/redo. Before each change the caller records a snapshot of the state;
 * rapid changes with the same coalesce key (typing in one card, nudging) share one undo step.
 */
export class History<T> {
	private undoStack: T[] = [];
	private redoStack: T[] = [];
	private lastKey: string | null = null;
	private lastTime = 0;

	constructor(
		private readonly limit = 100,
		private readonly coalesceMs = 1200,
		private readonly now: () => number = () => Date.now()
	) {}

	/**
	 * Record the state prior to a change. `before` may be a function so the (possibly expensive)
	 * snapshot is only taken when a new undo step is actually created.
	 * Returns true if a new undo step was created.
	 */
	record(before: T | (() => T), coalesceKey?: string): boolean {
		const t = this.now();
		const coalesce =
			coalesceKey !== undefined &&
			coalesceKey === this.lastKey &&
			t - this.lastTime < this.coalesceMs &&
			this.undoStack.length > 0;
		this.lastKey = coalesceKey ?? null;
		this.lastTime = t;
		this.redoStack = [];
		if (coalesce) return false;
		this.undoStack.push(typeof before === 'function' ? (before as () => T)() : before);
		if (this.undoStack.length > this.limit) this.undoStack.shift();
		return true;
	}

	/** Stop the current coalescing run (e.g. when the user leaves a text field). */
	breakCoalescing() {
		this.lastKey = null;
	}

	undo(current: T): T | undefined {
		const prev = this.undoStack.pop();
		if (prev === undefined) return undefined;
		this.redoStack.push(current);
		this.lastKey = null;
		return prev;
	}

	redo(current: T): T | undefined {
		const next = this.redoStack.pop();
		if (next === undefined) return undefined;
		this.undoStack.push(current);
		this.lastKey = null;
		return next;
	}

	clear() {
		this.undoStack = [];
		this.redoStack = [];
		this.lastKey = null;
	}

	get canUndo() {
		return this.undoStack.length > 0;
	}
	get canRedo() {
		return this.redoStack.length > 0;
	}
}
