import type { Json } from '../../../shared/json.ts';
import type { ExampleResult, ToolAccess } from '../domain/evaluation.ts';

// Errors carry a reason readable by the creator, never a secret's value.

/** The agents' workspaces, as the factory wrote them. */
export interface Workspaces {
    /** The definition of the agent's workspace; undefined when there is none. */
    definitionOf(reference: string): Promise<string | undefined>;
}

/** Where the IT enters the access of each company tool. */
export interface ToolAccessStore {
    /** The access of the tool; empty when the IT entered none. */
    accessOf(tool: string): Promise<ToolAccess>;
}

/** One run of the agent on its cases. */
export type AgentRun = {
    reference: string;
    engineImage: string;
    /** The cases of Docker Agent's eval, by example id. */
    cases: Map<string, Json>;
    /** The variables of the agent's company tools, with their values. */
    environment: ToolAccess;
};

export type RunOutcome = { ok: true; results: ExampleResult[] } | { ok: false; reason: string };

export interface AgentRunner {
    run(run: AgentRun): Promise<RunOutcome>;
}
