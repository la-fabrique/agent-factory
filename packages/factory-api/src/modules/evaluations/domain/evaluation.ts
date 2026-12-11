import { digestOf } from '../../../shared/digest.ts';
import { isJsonObject, type Json } from '../../../shared/json.ts';
import type { Example } from './example.ts';

export type ExampleResult = { id: string; passed: boolean; reason?: string };

// What an evaluation ran on, as fingerprints: a new definition or a changed example no longer matches them.
export type EvaluationSummary = { definitionDigest: string; examplesDigest: string; results: ExampleResult[] };

export type ExampleView = Example & { result?: { passed: boolean; reason?: string } };

export type EvaluationView = { examples: ExampleView[]; evaluated: boolean; outOfDate: boolean; passed: number; total: number };

/** How the agent fared on its last evaluation, shown next to its state. */
export type EvaluationMark = { passed: number; total: number; outOfDate: boolean };

export const examplesDigestOf = (examples: Map<string, string>): string => digestOf(JSON.stringify([...examples].sort(([a], [b]) => a.localeCompare(b))));

export function isOutOfDate(summary: EvaluationSummary, definition: string | undefined, examples: Map<string, string>): boolean {
    return definition === undefined || summary.definitionDigest !== digestOf(definition) || summary.examplesDigest !== examplesDigestOf(examples);
}

// An example the report says nothing of did not pass: a broken run must not look like a passed one.
export function resultsFor(ids: string[], reported: ExampleResult[]): ExampleResult[] {
    const byId = new Map(reported.map(result => [result.id, result]));
    return ids.map(id => byId.get(id) ?? { id, passed: false, reason: "aucun résultat : l'agent n'a pas répondu à cet exemple" });
}

export function markOf(summary: EvaluationSummary, outOfDate: boolean): EvaluationMark {
    return { passed: summary.results.filter(result => result.passed).length, total: summary.results.length, outOfDate };
}

// A failed evaluation keeps blocking once out of date: a new definition proves nothing until it is evaluated again.
// A passed one that is out of date does not: evaluating is optional.
export const failedExamplesOf = (summary: EvaluationSummary): ExampleResult[] => summary.results.filter(result => !result.passed);

export function viewOf(examples: Map<string, Example>, summary: EvaluationSummary | undefined, outOfDate: boolean): EvaluationView {
    const results = new Map((summary?.results ?? []).map(result => [result.id, result]));
    return {
        examples: [...examples].map(([id, example]) => {
            const result = results.get(id);
            return result === undefined ? example : { ...example, result: withReason(result) };
        }),
        evaluated: summary !== undefined,
        outOfDate,
        ...(summary === undefined ? { passed: 0, total: 0 } : markOf(summary, outOfDate))
    };
}

/** Each result of an evaluation with its example; a case the factory cannot read is named by its id. */
export function evaluatedExamplesOf(examples: Map<string, Example>, summary: EvaluationSummary): ExampleView[] {
    return summary.results.map(result => ({
        question: examples.get(result.id)?.question ?? result.id,
        expected: examples.get(result.id)?.expected ?? '',
        result: withReason(result)
    }));
}

const withReason = ({ passed, reason }: ExampleResult): { passed: boolean; reason?: string } => (reason === undefined ? { passed } : { passed, reason });

export function summaryOf(content: string | undefined): EvaluationSummary | undefined {
    if (content === undefined) return undefined;
    let parsed: Json;
    try {
        parsed = JSON.parse(content) as Json;
    } catch {
        return undefined;
    }
    if (!isJsonObject(parsed) || typeof parsed.definitionDigest !== 'string' || typeof parsed.examplesDigest !== 'string') return undefined;
    if (!Array.isArray(parsed.results)) return undefined;
    const results = parsed.results.flatMap(result =>
        isJsonObject(result) && typeof result.id === 'string' && typeof result.passed === 'boolean'
            ? [{ id: result.id, passed: result.passed, ...(typeof result.reason === 'string' ? { reason: result.reason } : {}) }]
            : []
    );
    return { definitionDigest: parsed.definitionDigest, examplesDigest: parsed.examplesDigest, results };
}
