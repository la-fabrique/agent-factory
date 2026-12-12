import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';
import type { ExampleResult } from '../domain/evaluation.ts';

// The run JSON Docker Agent's eval writes: one session per case, with the case's input_id and its eval_result.
export function resultsOf(report: string): ExampleResult[] | undefined {
    let parsed: Json;
    try {
        parsed = JSON.parse(report) as Json;
    } catch {
        return undefined;
    }
    if (!isJsonObject(parsed) || !Array.isArray(parsed.sessions)) return undefined;
    return parsed.sessions.flatMap(session => {
        if (!isJsonObject(session) || typeof session.input_id !== 'string' || !isJsonObject(session.eval_result)) return [];
        const passed = session.eval_result.passed === true;
        return [passed ? { id: session.input_id, passed } : { id: session.input_id, passed, reason: reasonOf(session.eval_result) }];
    });
}

// The judge's own words when it gave them, otherwise what stopped the agent from answering.
function reasonOf(result: JsonObject): string {
    const checks = isJsonObject(result.checks) ? result.checks : {};
    const relevance = isJsonObject(checks.relevance) && Array.isArray(checks.relevance.results) ? checks.relevance.results : [];
    const judged = relevance.flatMap(item => (isJsonObject(item) && item.passed === false && typeof item.reason === 'string' ? [item.reason] : []));
    if (judged.length > 0) return judged.join('\n');
    if (typeof result.error === 'string' && result.error !== '') return result.error;
    const failures = Array.isArray(result.failures) ? result.failures.filter(item => typeof item === 'string') : [];
    return failures.join('\n') || 'failed without a reason given by Docker Agent';
}
