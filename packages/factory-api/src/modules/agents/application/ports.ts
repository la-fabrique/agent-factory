import type { RequestedTool } from '../../tool-requests/index.ts';

// Errors carry a reason in French, given back as is.
export interface Workspaces {
    /** Every agent with a workspace, with or without a definition. */
    names(): Promise<string[]>;
    /** The agent's uid; undefined without a workspace. */
    uidOf(name: string): Promise<string | undefined>;
    /** The last accepted definition of that agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined>;
    readyDigestOf(name: string): Promise<string | undefined>;
    markReady(name: string, digest: string): Promise<void>;
}

// How the agent fared on its examples; it was never evaluated without a mark.
export interface Evaluations {
    markOf(name: string): Promise<{ passed: number; total: number; outOfDate: boolean } | undefined>;
    /** The questions of the examples that failed on its last evaluation, even an out-of-date one. */
    failingQuestionsOf(name: string): Promise<string[]>;
}

// Every agent the registry offers is published, whoever published it.
export interface PublishedAgents {
    listPublished(): Promise<{ name: string }[]>;
}

// The definition the factory published an agent with.
export interface PublishedVersions {
    /** Whether the factory published the agent: the registry also offers agents of other teams. */
    isOurs(name: string): Promise<boolean>;
    /** The digest of the definition the agent was published with, undefined when unknown. */
    digestOf(name: string): Promise<string | undefined>;
}

// Why the factory withdrew a published agent, when the IT withdrew one of its tools.
export interface Deactivations {
    reasonOf(name: string): Promise<string | undefined>;
}

// The tools agents wait for: an agent waiting for one cannot be ready.
export interface RequestedTools {
    list(): Promise<RequestedTool[]>;
}

// Errors carry a reason in French, given back as is.
export interface PlatformAgents {
    /** Who declared the agent of that name on the platform, undefined when no one did. */
    ownerOf(name: string): Promise<'factory' | 'other' | undefined>;
    /** Stops the agent and removes it from the platform and the chat; nothing to do when it is not there. */
    withdraw(name: string): Promise<void>;
}

// A requested tool outlives the agents that needed it.
export interface RequestedToolNeeds {
    forget(agent: string): Promise<void>;
}

export interface WorkspaceRemoval {
    /** Removes all the factory keeps of the agent, and remembers it was deleted: all of it, or nothing when it fails. */
    delete(name: string): Promise<void>;
}

export interface AgentLock {
    /** Runs the task once no other publication, deletion or deactivation of the agent runs. held aborts when the lock is
     * lost: the task checks it before each change, and one it stops starts over from the beginning. */
    run<T>(name: string, task: (held: AbortSignal) => Promise<T>): Promise<T>;
}
