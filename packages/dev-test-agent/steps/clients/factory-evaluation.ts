import { createHash } from 'node:crypto';
import { personTokenFor } from './oidc.ts';

/** What the factory gives an evaluator: the agent to evaluate, or why it may not be evaluated. */
export type AgentToEvaluate =
    | { status: 'evaluable'; name: string; uid: string; digest: string; llm: unknown; tools: string[] }
    | { status: 'refused'; reason: string; uid: string }
    | { status: 'unknown'; reason: string };

/** One example as an evaluator gives its result: passes or fails, and why. */
export type ExampleResult = { question: string; expected: string; passed: boolean; reason?: string };

const factoryApiUrl = process.env.FACTORY_API_URL ?? 'http://localhost:8080';
const factoryApiWithoutEvaluatorUrl = process.env.FACTORY_API_WITHOUT_EVALUATOR_URL ?? 'http://localhost:8086';

/** The fingerprint the factory gives of a definition: two equal digests mean the same definition. */
export const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex');

// An evaluator calls the factory with the token of the person who asked, as the assistant relays it.
async function asTheEvaluatorFor(person: string, init: RequestInit = {}): Promise<RequestInit> {
    const headers = new Headers(init.headers);
    headers.set('authorization', `Bearer ${await personTokenFor(person, 'factory-api')}`);
    return { ...init, headers };
}

const agentUrl = (agent: string, path: string, baseUrl = factoryApiUrl): string => `${baseUrl}/api/agents/${encodeURIComponent(agent)}/${path}`;

export async function askAgentToEvaluate(agent: string): Promise<AgentToEvaluate> {
    const response = await fetch(agentUrl(agent, 'to-evaluate'), await asTheEvaluatorFor('paul'));
    const body = (await response.json()) as Record<string, unknown>;
    if (response.status === 200) return { status: 'evaluable', ...(body as Omit<Extract<AgentToEvaluate, { status: 'evaluable' }>, 'status'>) };
    if (response.status === 409) return { status: 'refused', reason: String(body.error), uid: String(body.uid) };
    if (response.status === 404 && body.unknown === true) return { status: 'unknown', reason: String(body.error) };
    throw new Error(`agent to evaluate: HTTP ${response.status} ${JSON.stringify(body)}`);
}

/** outOfDate: an example changed since the evaluation, as the evaluator tells the factory. */
export type EvaluationResult = { uid: string; definitionDigest: string; examples: ExampleResult[]; outOfDate?: boolean };

export async function giveEvaluationResult(agent: string, result: EvaluationResult): Promise<void> {
    const response = await offerEvaluationResult(agent, result, factoryApiUrl);
    if (response.status !== 204) throw new Error(`evaluation result: HTTP ${response.status} ${await response.text()}`);
}

/** The result given to the same factory started without an evaluator: whether it took it. */
export async function giveEvaluationResultWithoutEvaluator(agent: string, result: EvaluationResult): Promise<boolean> {
    return (await offerEvaluationResult(agent, result, factoryApiWithoutEvaluatorUrl)).status === 204;
}

async function offerEvaluationResult(agent: string, result: EvaluationResult, baseUrl: string): Promise<Response> {
    return fetch(
        agentUrl(agent, 'evaluation', baseUrl),
        await asTheEvaluatorFor('paul', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ outOfDate: false, ...result })
        })
    );
}
