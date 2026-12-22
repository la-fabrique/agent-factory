import { createHash } from 'node:crypto';
import type { CompanyToolSummary } from './factory.ts';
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

/** What an evaluator reads of an agent: the content of each file by its path, its tools, and the uid of every answer. */
export type AgentReading =
    | { status: 'read'; uids: string[]; files: Map<string, string>; tools: CompanyToolSummary[]; rawTools: string }
    | { status: 'unknown' };

type Answer<T> = { status: 'read'; body: T & { uid: string }; raw: string } | { status: 'missing' | 'unknown' };

async function readFor<T>(agent: string, path: string): Promise<Answer<T>> {
    const response = await fetch(agentUrl(agent, path), await asTheEvaluatorFor('paul'));
    const raw = await response.text();
    if (response.status === 200) return { status: 'read', body: JSON.parse(raw), raw };
    if (response.status === 404) return { status: JSON.parse(raw).unknown === true ? 'unknown' : 'missing' };
    throw new Error(`reading ${path} of ${agent}: HTTP ${response.status} ${raw}`);
}

const readFileFor = (agent: string, path: string) => readFor<{ content: string }>(agent, `files/${encodeURIComponent(path)}`);

export async function readAgentAsEvaluator(agent: string): Promise<AgentReading> {
    const [listed, tools] = await Promise.all([readFor<{ files: string[] }>(agent, 'files'), readFor<{ tools: CompanyToolSummary[] }>(agent, 'tools')]);
    if (listed.status === 'unknown' && tools.status === 'unknown') return { status: 'unknown' };
    if (listed.status !== 'read' || tools.status !== 'read') throw new Error(`reading ${agent}: files ${listed.status}, tools ${tools.status}`);
    const files = new Map<string, string>();
    const uids = [listed.body.uid, tools.body.uid];
    for (const path of listed.body.files) {
        const file = await readFileFor(agent, path);
        if (file.status !== 'read') throw new Error(`reading ${path} of ${agent}: ${file.status}`);
        files.set(path, file.body.content);
        uids.push(file.body.uid);
    }
    return { status: 'read', uids, files, tools: tools.body.tools, rawTools: tools.raw };
}

/** Whether the agent has the file, or is not known at all. */
export async function lookForFileAsEvaluator(agent: string, path: string): Promise<'read' | 'missing' | 'unknown'> {
    return (await readFileFor(agent, path)).status;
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
