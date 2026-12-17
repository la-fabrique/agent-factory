import { createHash } from 'node:crypto';
import type { Json } from '../../../shared/json.ts';
import type { Example } from './evaluation-request.ts';

export type ExampleResult = { id: string; passed: boolean; reason?: string };

export type Evaluation =
    | { id: string; state: 'running' }
    | { id: string; state: 'done'; results: ExampleResult[] }
    | { id: string; state: 'failed'; reason: string };

/** The values a tool's access gives the agent, by variable name. */
export type ToolAccess = Record<string, string>;

/** Whether the workspace holds the very definition the factory asks to evaluate. */
export const isDefinitionOf = (definition: string, digest: string): boolean => createHash('sha256').update(definition).digest('hex') === digest;

// An example the report says nothing of did not pass: a broken run must not look like a passed one.
export function resultsFor(examples: Example[], reported: ExampleResult[]): ExampleResult[] {
    const byId = new Map(reported.map(result => [result.id, result]));
    return examples.map(({ id }) => byId.get(id) ?? { id, passed: false, reason: 'no result: the agent did not answer this example' });
}

// A case of Docker Agent's eval: the question as the only user message, and what the answer must say as the one
// criterion the judge checks. The id comes back as is in the report, to tell which example each result is for.
export function caseOf({ id, question, expected }: Example): Json {
    return {
        input_id: id,
        title: question,
        messages: [{ message: { agent_name: 'root', message: { role: 'user', content: question } } }],
        evals: { relevance: [`The answer says: ${JSON.stringify(expected)}`] }
    };
}

/**
 * The variables the agent gets from its tools' access, or why it cannot get them: a variable the platform sets for the
 * evaluation itself, or two tools giving one variable different values, would make the agent reach the wrong place.
 */
export function environmentOf(accesses: Map<string, ToolAccess>, reserved: string[]): ToolAccess | string {
    const environment: ToolAccess = {};
    for (const [tool, access] of accesses) {
        for (const [variable, value] of Object.entries(access)) {
            if (reserved.includes(variable)) return `the access of the tool ${tool} sets ${variable}, which the evaluation sets itself`;
            if (variable in environment && environment[variable] !== value) return `two tools give ${variable} different values`;
            environment[variable] = value;
        }
    }
    return environment;
}

// A reason reaches the creator: a secret the agent printed, or that the judge quotes, must not. A value too short to be
// a secret would mask ordinary words.
const MIN_MASKED_LENGTH = 4;

export function maskedOf(evaluation: Evaluation, secrets: string[]): Evaluation {
    // The longest first: masking a value that starts another one would leave the end of the longer readable.
    const values = secrets.filter(value => value.length >= MIN_MASKED_LENGTH).sort((a, b) => b.length - a.length);
    const mask = (text: string): string => values.reduce((masked, value) => masked.split(value).join('***'), text);
    if (evaluation.state === 'failed') return { ...evaluation, reason: mask(evaluation.reason) };
    if (evaluation.state === 'running') return evaluation;
    return { ...evaluation, results: evaluation.results.map(result => (result.reason === undefined ? result : { ...result, reason: mask(result.reason) })) };
}
