import { digestOf } from '../../../shared/digest.ts';
import { isJsonObject, type Json } from '../../../shared/json.ts';
import { slugOf } from '../../../shared/slug.ts';

/** Paul's question, and what the answer must say, in his words. */
export type Example = { question: string; expected: string };

const MAX_ID_LENGTH = 60;
const SUFFIX_LENGTH = 12;
const CRITERION_PREFIX = 'The answer says: ';

/** "How many RTT days do I get?" becomes how-many-rtt-days-do-i-get: the same question replaces its example. */
export function exampleIdOf(question: string): string {
    const id = slugOf(question, MAX_ID_LENGTH + 1);
    // Two long questions may start alike, and an empty slug says nothing: the question's digest tells them apart.
    if (id !== '' && id.length <= MAX_ID_LENGTH) return id;
    return `${slugOf(question, MAX_ID_LENGTH - SUFFIX_LENGTH - 1).replace(/-+$/, '') || 'example'}-${digestOf(question).slice(0, SUFFIX_LENGTH)}`;
}

// A case of Docker Agent's eval: the question as the only user message, and what the answer must say as the one
// criterion the judge checks. The id comes back as is in the report, to tell which example each result is for.
export function caseOf(id: string, example: Example): Json {
    return {
        input_id: id,
        title: example.question,
        messages: [{ message: { agent_name: 'root', message: { role: 'user', content: example.question } } }],
        evals: { relevance: [`${CRITERION_PREFIX}${JSON.stringify(example.expected)}`] }
    };
}

/** The example a case holds; undefined for a case the factory did not write. */
export function exampleOf(content: string): Example | undefined {
    const parsed = parse(content);
    if (!isJsonObject(parsed) || !isJsonObject(parsed.evals) || !Array.isArray(parsed.evals.relevance)) return undefined;
    const criterion = parsed.evals.relevance[0];
    if (typeof parsed.title !== 'string' || typeof criterion !== 'string' || !criterion.startsWith(CRITERION_PREFIX)) return undefined;
    const expected = parse(criterion.slice(CRITERION_PREFIX.length));
    return typeof expected === 'string' ? { question: parsed.title, expected } : undefined;
}

/** The examples the cases hold, by id; a case the factory did not write is left out. */
export function examplesById(cases: Map<string, string>): Map<string, Example> {
    return new Map(
        [...cases].flatMap(([id, content]): [string, Example][] => {
            const example = exampleOf(content);
            return example === undefined ? [] : [[id, example]];
        })
    );
}

function parse(text: string): Json | undefined {
    try {
        return JSON.parse(text) as Json;
    } catch {
        return undefined;
    }
}
