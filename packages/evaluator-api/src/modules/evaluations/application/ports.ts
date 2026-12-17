import type { ExampleResult, FactoryResult } from '../domain/evaluation.ts';
import type { Example } from '../domain/example.ts';

/** What the agent needs to run, as a publication would give it: its LLM, and the names of its company tools. */
export type AgentNeeds = { llm: { provider: string; models: string[] }; tools: string[] };

/**
 * An agent as the factory gives it to evaluate: known by a uid it never gives to another agent. Without `evaluable`,
 * the factory says why it may not be evaluated in `refusal`.
 */
export type FactoryAgent = {
    name: string;
    uid: string;
    evaluable?: AgentNeeds & { digest: string };
    refusal?: string;
};

/** The person's token, relayed as received: the factory checks their teams and their role itself. */
export type Authorization = string | undefined;

// Errors carry a reason in French, given back as is.
export interface Factory {
    /**
     * The agent, or why the person cannot reach it. gone: the factory says it no longer knows the agent, and only then
     * does the evaluator drop what it kept of it; any other refusal may be passing, and must not lose the examples.
     */
    agentOf(name: string, as: Authorization): Promise<FactoryAgent | { unknown: string; gone: boolean }>;
    /** The agents the factory shows the person, each with its uid. */
    agentsOf(as: Authorization): Promise<{ name: string; uid: string }[]>;
    /** False when the factory no longer knows this agent under this uid. */
    giveResult(name: string, result: FactoryResult, as: Authorization): Promise<boolean>;
}

// What the evaluator keeps of each agent, under its uid: never under its name, which another agent may take later.
export interface EvaluationStore {
    /** The agent's cases, by example id. */
    examples(uid: string): Promise<Map<string, string>>;
    writeExample(agent: { name: string; uid: string }, id: string, content: string): Promise<void>;
    lastEvaluation(uid: string): Promise<string | undefined>;
    writeEvaluation(uid: string, summary: string, report: string): Promise<void>;
    /** The summary of every evaluation of the agent, by id, the latest first. */
    evaluations(uid: string): Promise<{ id: string; summary: string }[]>;
    /** Forgets every agent kept under this name but another uid, or under any uid when none is given. */
    forgetOthers(name: string, uid?: string): Promise<void>;
}

/** What the evaluator asks the runner: names and references only, never a secret. */
export type EvaluationRequest = AgentNeeds & {
    name: string;
    /** The digest of the definition the agent's workspace holds. */
    digest: string;
    examples: (Example & { id: string })[];
};

export type RunnerRun = { ok: true; results: ExampleResult[]; report: string } | { ok: false; reason: string };

// Runs the agent on each example, with the access of its company tools.
export interface Runner {
    run(request: EvaluationRequest): Promise<RunnerRun>;
}
