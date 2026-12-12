import type { ExampleResult } from '../domain/evaluation.ts';
import type { Example } from '../domain/example.ts';

// Errors carry a reason in French, given back as is.
export interface EvaluationStore {
    /** The last accepted definition of the agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined>;
    /** Why the agent has no workspace to work on; undefined when it has one. */
    unstartedReason(name: string): Promise<string | undefined>;
    /** The agent's cases, by example id. */
    examples(name: string): Promise<Map<string, string>>;
    writeExample(name: string, id: string, content: string): Promise<void>;
    lastEvaluation(name: string): Promise<string | undefined>;
    writeEvaluation(name: string, summary: string, report: string): Promise<void>;
}

/** What the agent needs to run, as a publication would give it: its LLM, and the names of its company tools. */
export type AgentNeeds = { llm: { provider: string; models: string[] }; tools: string[] };

// Errors carry a reason in French, given back as is.
export interface AgentProfiles {
    /** Why the agent cannot run, as a string: its definition does not say what it needs, or its creator's teams cannot use one of its tools. */
    needsOf(name: string, definition: string, creatorTeams: string[]): Promise<AgentNeeds | string>;
}

/** What the factory asks to evaluate: names and references only, never a secret. */
export type EvaluationRequest = AgentNeeds & {
    name: string;
    /** The digest of the definition the agent's workspace holds. */
    digest: string;
    examples: (Example & { id: string })[];
};

export type EvaluatorRun = { ok: true; results: ExampleResult[]; report: string } | { ok: false; reason: string };

// Runs the agent on each example, with the access of its company tools.
export interface Evaluator {
    run(request: EvaluationRequest): Promise<EvaluatorRun>;
}
