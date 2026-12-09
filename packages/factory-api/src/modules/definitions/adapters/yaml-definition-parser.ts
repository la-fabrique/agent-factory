import { parseDocument } from 'yaml';
import type { Json } from '../../../shared/json.ts';
import type { DefinitionParser, Outcome } from '../application/ports.ts';

export class YamlDefinitionParser implements DefinitionParser {
    parse(yaml: string): Outcome<Json> {
        // Merge keys `<<` are applied as Docker Agent does: otherwise a `<<: *anchor` would hide from the catalog check
        // a toolset that Docker Agent would load.
        const document = parseDocument(yaml, { merge: true });
        const [error] = document.errors;
        if (error) return { ok: false, reason: `YAML illisible : ${error.message}` };
        return { ok: true, value: toJson(document.toJS()) };
    }
}

// Dates and other YAML objects become text, so the result is plain Json.
function toJson(value: unknown): Json {
    if (value === null || value === undefined) return null;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.map(toJson);
    if (value instanceof Map) return Object.fromEntries([...value].map(([key, item]) => [String(key), toJson(item)]));
    if (typeof value === 'object' && value.constructor === Object) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toJson(item)]));
    }
    return String(value);
}
