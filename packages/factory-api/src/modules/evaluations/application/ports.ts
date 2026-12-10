import type { ExampleResult } from '../domain/evaluation.ts';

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

export type EvaluatorRun = { ok: true; results: ExampleResult[]; report: string } | { ok: false; reason: string };

// Runs every case of the agent on the definition it holds at that moment.
export interface Evaluator {
    run(name: string): Promise<EvaluatorRun>;
}
