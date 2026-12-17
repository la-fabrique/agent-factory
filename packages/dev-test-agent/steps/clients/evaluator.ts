import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EvaluatedExample } from './factory.ts';
import { callMcpTool, replyOf, type ToolReply } from './mcp.ts';
import { personTokenFor } from './oidc.ts';

/** What the evaluator shows of an agent: its examples, with their result on the last evaluation. */
export type AgentExamples = { examples: EvaluatedExample[]; evaluated: boolean; outOfDate: boolean; passed: number; total: number };

const evaluatorApiUrl = process.env.EVALUATOR_API_URL ?? 'http://localhost:8090';

// The token the chat sends the assistant names the factory and the evaluator: the assistant relays it to both.
const assistantTokenOf = (person: string): Promise<string> => personTokenFor(person, 'factory-api');

export async function addExample(agent: string, question: string, expected: string): Promise<ToolReply> {
    return replyOf(await callMcpTool(`${evaluatorApiUrl}/mcp`, 'add_example', { agent, question, expected }, await assistantTokenOf('paul')));
}

export async function evaluateAgent(agent: string): Promise<ToolReply> {
    return replyOf(await callMcpTool(`${evaluatorApiUrl}/mcp`, 'evaluate_agent', { agent }, await assistantTokenOf('paul')));
}

export async function readExamples(agent: string, person = 'paul'): Promise<AgentExamples> {
    const examples = await openExamples(agent, person);
    if (examples === undefined) throw new Error(`examples: the factory does not know the agent ${agent}`);
    return examples;
}

/** The agent's examples in the evaluator, undefined when the factory no longer knows the agent. */
export async function openExamples(agent: string, person = 'paul'): Promise<AgentExamples | undefined> {
    const response = await fetch(`${evaluatorApiUrl}/api/agents/${encodeURIComponent(agent)}/examples`, {
        headers: { authorization: `Bearer ${await assistantTokenOf(person)}` }
    });
    if (response.status === 404) return undefined;
    if (response.status !== 200) throw new Error(`examples: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as AgentExamples;
}

/** An agent of the person's teams in the evaluator, with how it fared on its last evaluation. */
export type EvaluatorAgent = { name: string; evaluations: number; last?: { passed: number; total: number } };
export type EvaluationEntry = { id: string; at: string; passed: number; total: number };
export type EvaluationRecord = { id: string; at: string; examples: { question: string; expected: string; passed: boolean; reason?: string }[] };
export type ExampleHistory = { question: string; expected: string; outcomes: { evaluation: string; passed: boolean; reason?: string }[] };

async function readFromEvaluator<T>(path: string, person: string): Promise<T> {
    const response = await fetch(`${evaluatorApiUrl}${path}`, { headers: { authorization: `Bearer ${await assistantTokenOf(person)}` } });
    if (response.status !== 200) throw new Error(`${path}: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as T;
}

const agentPath = (agent: string) => `/api/agents/${encodeURIComponent(agent)}`;

export const listEvaluatorAgents = async (person = 'paul'): Promise<EvaluatorAgent[]> =>
    (await readFromEvaluator<{ agents: EvaluatorAgent[] }>('/api/agents', person)).agents;

export const listEvaluations = async (agent: string): Promise<EvaluationEntry[]> =>
    (await readFromEvaluator<{ evaluations: EvaluationEntry[] }>(`${agentPath(agent)}/evaluations`, 'paul')).evaluations;

export const readEvaluationRecord = (agent: string, id: string): Promise<EvaluationRecord> =>
    readFromEvaluator(`${agentPath(agent)}/evaluations/${encodeURIComponent(id)}`, 'paul');

export const readExampleHistory = (agent: string, question: string): Promise<ExampleHistory> =>
    readFromEvaluator(`${agentPath(agent)}/examples/${encodeURIComponent(question)}`, 'paul');

const evaluationsDir = process.env.EVALUATIONS_DIR ?? '/evaluations';

/** How many folders of the evaluator's volume still belong to an agent of that name, whatever its uid. */
export async function keptFoldersOf(agent: string): Promise<number> {
    const folders = await readdir(evaluationsDir).catch(() => []);
    const owners = await Promise.all(folders.map(folder => readFile(join(evaluationsDir, folder, 'agent'), 'utf8').catch(() => '')));
    return owners.filter(owner => owner.trim() === agent).length;
}
