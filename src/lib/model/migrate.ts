import { SCHEMA_VERSION, type Board, type Project } from './types.ts';

/**
 * Upgrade stored JSON to the current schema. Each step takes version N to N+1.
 * Add steps here when SCHEMA_VERSION is bumped; never edit an existing step.
 */
type Step = (doc: Record<string, unknown>) => Record<string, unknown>;

const projectSteps: Record<number, Step> = {};
const boardSteps: Record<number, Step> = {};

function run(doc: Record<string, unknown>, steps: Record<number, Step>, what: string) {
	let version = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 1;
	if (version > SCHEMA_VERSION) {
		throw new Error(
			`${what} was saved by a newer version of the editor (schema ${version} > ${SCHEMA_VERSION}).`
		);
	}
	while (version < SCHEMA_VERSION) {
		const step = steps[version];
		if (!step) throw new Error(`No migration for ${what} schema ${version}`);
		doc = step(doc);
		version++;
	}
	doc.schemaVersion = SCHEMA_VERSION;
	return doc;
}

export function migrateProject(raw: unknown): Project {
	const doc = run({ ...(raw as Record<string, unknown>) }, projectSteps, 'Project');
	const p = doc as unknown as Project;
	p.archived ??= false;
	p.cover ??= null;
	p.sections ??= [];
	return p;
}

export function migrateBoard(raw: unknown): Board {
	const doc = run({ ...(raw as Record<string, unknown>) }, boardSteps, 'Board');
	const b = doc as unknown as Board;
	b.parentBoardId ??= null;
	b.revision ??= 0;
	b.viewport ??= { x: 0, y: 0, zoom: 1 };
	b.fields ??= {};
	b.cards ??= [];
	b.edges ??= [];
	b.outline ??= { order: [], excluded: [] };
	return b;
}
