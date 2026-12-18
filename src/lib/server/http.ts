import { json } from '@sveltejs/kit';
import { HttpError } from './errors.ts';

/** Run an API handler, turning thrown HttpErrors into JSON error responses. */
export async function api(fn: () => Promise<Response>): Promise<Response> {
	try {
		return await fn();
	} catch (err) {
		if (err instanceof HttpError) {
			return json({ error: err.message, ...err.details }, { status: err.status });
		}
		console.error(err);
		return json({ error: 'Internal error' }, { status: 500 });
	}
}

/** Parse a JSON request body, or throw a 400. */
export async function body(request: Request): Promise<Record<string, unknown>> {
	try {
		const data: unknown = await request.json();
		if (typeof data === 'object' && data !== null && !Array.isArray(data))
			return data as Record<string, unknown>;
	} catch {
		// fall through
	}
	throw new HttpError(400, 'Expected a JSON object body');
}
