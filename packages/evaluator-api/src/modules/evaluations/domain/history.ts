import { isJsonObject, type Json } from '../../../shared/json.ts';

/** One example as it was evaluated: its question and expected answer then, even if Paul changed them since. */
export type EvaluatedExample = { id: string; question: string; expected: string; passed: boolean; reason?: string };

/** One evaluation of an agent, as kept: when it ran, and each example's result. */
export type EvaluationRecord = { id: string; at: string; examples: EvaluatedExample[] };

/** An evaluation in the list of an agent's evaluations: how many examples passed. */
export type EvaluationEntry = { id: string; at: string; passed: number; total: number };

/** The result of one example in one evaluation; an evaluation that did not have the example is left out. */
export type ExampleOutcome = { evaluation: string; at: string; passed: boolean; reason?: string };

/** One example followed across the evaluations, the latest first. */
export type ExampleHistory = { id: string; question: string; expected: string; outcomes: ExampleOutcome[] };

/** The evaluation kept under that id; undefined for a summary this evaluator did not write. */
export function recordOf(id: string, content: string): EvaluationRecord | undefined {
    const parsed = parse(content);
    if (!isJsonObject(parsed) || typeof parsed.at !== 'string' || !Array.isArray(parsed.results)) return undefined;
    const examples = parsed.results.flatMap((result): EvaluatedExample[] => {
        if (!isJsonObject(result) || typeof result.id !== 'string' || typeof result.passed !== 'boolean') return [];
        return [
            {
                id: result.id,
                // A summary of an evaluation older than the questions it keeps names each example by its id.
                question: typeof result.question === 'string' ? result.question : result.id,
                expected: typeof result.expected === 'string' ? result.expected : '',
                passed: result.passed,
                ...(typeof result.reason === 'string' ? { reason: result.reason } : {})
            }
        ];
    });
    return { id, at: parsed.at, examples };
}

export function entryOf({ id, at, examples }: EvaluationRecord): EvaluationEntry {
    return { id, at, passed: examples.filter(example => example.passed).length, total: examples.length };
}

/** The example across the records, latest first; undefined when no record has it. */
export function historyOf(records: EvaluationRecord[], exampleId: string): ExampleHistory | undefined {
    const evaluated = records.flatMap(record => {
        const example = record.examples.find(candidate => candidate.id === exampleId);
        return example === undefined ? [] : [{ record, example }];
    });
    const latest = evaluated[0]?.example;
    if (latest === undefined) return undefined;
    return {
        id: exampleId,
        question: latest.question,
        expected: latest.expected,
        outcomes: evaluated.map(({ record, example }) => ({
            evaluation: record.id,
            at: record.at,
            passed: example.passed,
            ...(example.reason === undefined ? {} : { reason: example.reason })
        }))
    };
}

function parse(text: string): Json | undefined {
    try {
        return JSON.parse(text) as Json;
    } catch {
        return undefined;
    }
}
