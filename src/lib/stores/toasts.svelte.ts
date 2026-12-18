export interface Toast {
	id: number;
	message: string;
	kind: 'info' | 'error' | 'success';
}

let nextId = 1;

class ToastStore {
	items = $state<Toast[]>([]);

	show(message: string, kind: Toast['kind'] = 'info', ms = kind === 'error' ? 6000 : 3000) {
		const id = nextId++;
		this.items.push({ id, message, kind });
		setTimeout(() => this.dismiss(id), ms);
	}
	error(err: unknown) {
		this.show(err instanceof Error ? err.message : String(err), 'error');
	}
	dismiss(id: number) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toasts = new ToastStore();
