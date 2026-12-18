export class HttpError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly details?: Record<string, unknown>
	) {
		super(message);
	}
}

export class NotFoundError extends HttpError {
	constructor(message = 'Not found') {
		super(404, message);
	}
}

export class ValidationError extends HttpError {
	constructor(message: string) {
		super(400, message);
	}
}

export class ConflictError extends HttpError {
	constructor(message: string, details?: Record<string, unknown>) {
		super(409, message, details);
	}
}
