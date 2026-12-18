/** How much of a section's Brief has been answered. */
import { isFieldEmpty } from './factory.ts';
import { fieldsFor } from './sections.ts';
import type { FieldValue, SectionKind } from './types.ts';

export function briefProgress(kind: SectionKind, fields: Record<string, FieldValue>) {
	const defs = fieldsFor(kind);
	const filled = defs.filter((d) => {
		const v = fields[d.key];
		return v !== undefined && v.type === d.type && !isFieldEmpty(v);
	}).length;
	return { filled, total: defs.length };
}
