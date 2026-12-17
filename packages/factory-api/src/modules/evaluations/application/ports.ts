// Errors carry a reason in French, given back as is.
export interface EvaluationStore {
    /** The last accepted definition of the agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined>;
    /** Why the agent has no workspace to work on; undefined when it has one. */
    unstartedReason(name: string): Promise<string | undefined>;
    /** The uid the factory never gives to another agent; undefined without a workspace. */
    uidOf(name: string): Promise<string | undefined>;
    lastEvaluation(name: string): Promise<string | undefined>;
    writeEvaluation(name: string, result: string): Promise<void>;
}

/** What the agent needs to run, as a publication would give it: its LLM, and the names of its company tools. */
export type AgentNeeds = { llm: { provider: string; models: string[] }; tools: string[] };

// Errors carry a reason in French, given back as is.
export interface AgentProfiles {
    /** Why the agent cannot run, as a string: its definition does not say what it needs, or its creator's teams cannot use one of its tools. */
    needsOf(name: string, definition: string, creatorTeams: string[]): Promise<AgentNeeds | string>;
}
