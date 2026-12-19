import { digestOf } from '../../../shared/digest.ts';
import { isJsonObject, type Json } from '../../../shared/json.ts';

/** One of the creator's examples as the evaluator gave it: in their words, with whether it passes and why not. */
export type ExampleResult = { question: string; expected: string; passed: boolean; reason?: string };

/**
 * The last result an evaluator gave for an agent: the agent it was (its uid), the definition it evaluated, each
 * example's result. outOfDate: an example changed since, which only the evaluator knows.
 */
export type EvaluationResult = { uid: string; definitionDigest: string; outOfDate: boolean; examples: ExampleResult[] };

export type ExampleView = { question: string; expected: string; result?: { passed: boolean; reason?: string } };

export type EvaluationView = { examples: ExampleView[]; evaluated: boolean; outOfDate: boolean; passed: number; total: number };

/** How the agent fared on its last evaluation, shown next to its state. */
export type EvaluationMark = { passed: number; total: number; outOfDate: boolean };

export const isOutOfDate = (result: EvaluationResult, definition: string | undefined): boolean =>
    result.outOfDate || definition === undefined || result.definitionDigest !== digestOf(definition);

export function markOf(result: EvaluationResult, outOfDate: boolean): EvaluationMark {
    return { passed: result.examples.filter(example => example.passed).length, total: result.examples.length, outOfDate };
}

export function viewOf(result: EvaluationResult | undefined, outOfDate: boolean): EvaluationView {
    if (result === undefined) return { examples: [], evaluated: false, outOfDate: false, passed: 0, total: 0 };
    const examples = result.examples.map(({ question, expected, passed, reason }) => ({
        question,
        expected,
        result: reason === undefined ? { passed } : { passed, reason }
    }));
    return { examples, evaluated: true, ...markOf(result, outOfDate) };
}

// A failed evaluation keeps blocking once out of date: a new definition proves nothing until it is evaluated again.
// A passed one that is out of date does not: evaluating is optional.
export const failingQuestionsOf = (result: EvaluationResult): string[] => result.examples.filter(example => !example.passed).map(example => example.question);

/** The result an evaluator gives, or why it is not one. */
export function resultOf(body: Json | undefined): EvaluationResult | string {
    if (!isJsonObject(body)) return "le résultat n'est pas un objet JSON";
    const { uid, definitionDigest, outOfDate = false, examples } = body;
    if (typeof uid !== 'string' || uid === '') return "le résultat ne nomme pas l'uid de l'agent évalué";
    if (typeof definitionDigest !== 'string' || definitionDigest === '') return 'le résultat ne nomme pas la définition évaluée';
    if (typeof outOfDate !== 'boolean') return 'outOfDate doit être vrai ou faux';
    // An evaluation runs at least one example: a result without any would show as one where everything passes.
    if (!Array.isArray(examples) || examples.length === 0) return "le résultat ne donne pas d'exemples";
    const results = examples.map(exampleResultOf);
    if (results.some(result => result === undefined)) return 'chaque exemple a une question, ce que la réponse doit dire et s’il passe';
    return { uid, definitionDigest, outOfDate, examples: results.filter(result => result !== undefined) };
}

function exampleResultOf(example: Json): ExampleResult | undefined {
    if (!isJsonObject(example)) return undefined;
    const { question, expected, passed, reason } = example;
    if (typeof question !== 'string' || typeof expected !== 'string' || typeof passed !== 'boolean') return undefined;
    return typeof reason === 'string' ? { question, expected, passed, reason } : { question, expected, passed };
}

/** The result kept for an agent; undefined for a missing or unreadable one, as for an agent never evaluated. */
export function storedResultOf(content: string | undefined): EvaluationResult | undefined {
    if (content === undefined) return undefined;
    try {
        const result = resultOf(JSON.parse(content) as Json);
        return typeof result === 'string' ? undefined : result;
    } catch {
        return undefined;
    }
}
