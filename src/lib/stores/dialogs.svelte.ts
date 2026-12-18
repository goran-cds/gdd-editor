/** Promise-based replacements for window.prompt / window.confirm, rendered by DialogHost. */

export interface PromptRequest {
	kind: 'prompt' | 'confirm';
	title: string;
	message?: string;
	value: string;
	placeholder?: string;
	confirmLabel: string;
	danger: boolean;
	resolve: (value: string | boolean | null) => void;
}

class Dialogs {
	current = $state<PromptRequest | null>(null);

	prompt(
		title: string,
		opts: { value?: string; message?: string; placeholder?: string; confirmLabel?: string } = {}
	): Promise<string | null> {
		return new Promise((resolve) => {
			this.current?.resolve(null);
			this.current = {
				kind: 'prompt',
				title,
				message: opts.message,
				value: opts.value ?? '',
				placeholder: opts.placeholder,
				confirmLabel: opts.confirmLabel ?? 'Save',
				danger: false,
				resolve: (v) => resolve(typeof v === 'string' ? v : null)
			};
		});
	}

	confirm(
		title: string,
		message: string,
		opts: { confirmLabel?: string; danger?: boolean } = {}
	): Promise<boolean> {
		return new Promise((resolve) => {
			this.current?.resolve(null);
			this.current = {
				kind: 'confirm',
				title,
				message,
				value: '',
				confirmLabel: opts.confirmLabel ?? 'OK',
				danger: opts.danger ?? false,
				resolve: (v) => resolve(v === true)
			};
		});
	}

	close(result: string | boolean | null) {
		const c = this.current;
		this.current = null;
		c?.resolve(result);
	}
}

export const dialogs = new Dialogs();
