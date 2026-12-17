import { call, failureOf } from './http.ts';

/** An agent of the factory, with how it fared on its last evaluation; never evaluated without `last`. */
export type EvaluatedAgent = { name: string; evaluations: number; last?: { passed: number; total: number } };

/** An evaluation in the list of an agent's evaluations. */
export type EvaluationEntry = { id: string; at: string; passed: number; total: number };

/** One example as it was evaluated. */
export type EvaluatedExample = { id: string; question: string; expected: string; passed: boolean; reason?: string };

export type EvaluationRecord = { id: string; at: string; examples: EvaluatedExample[] };

/** One example across the evaluations, the latest first. */
export type ExampleHistory = {
    id: string;
    question: string;
    expected: string;
    outcomes: { evaluation: string; at: string; passed: boolean; reason?: string }[];
};

const agentPath = (agent: string) => `/api/agents/${encodeURIComponent(agent)}`;

async function read<T>(path: string): Promise<T> {
    const response = await call(path);
    if (!response.ok) throw new Error(await failureOf(response));
    return (await response.json()) as T;
}

export const readAgents = async (): Promise<EvaluatedAgent[]> => (await read<{ agents: EvaluatedAgent[] }>('/api/agents')).agents;

export const readEvaluations = async (agent: string): Promise<EvaluationEntry[]> =>
    (await read<{ evaluations: EvaluationEntry[] }>(`${agentPath(agent)}/evaluations`)).evaluations;

export const readEvaluation = (agent: string, id: string): Promise<EvaluationRecord> => read(`${agentPath(agent)}/evaluations/${encodeURIComponent(id)}`);

export const readExample = (agent: string, question: string): Promise<ExampleHistory> => read(`${agentPath(agent)}/examples/${encodeURIComponent(question)}`);
