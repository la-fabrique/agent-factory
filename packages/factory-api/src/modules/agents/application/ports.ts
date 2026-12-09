import type { RequestedTool } from '../../tool-requests/index.ts';

// Errors carry a reason in French, given back as is.
export interface Workspaces {
    /** Every agent with a workspace, with or without a definition. */
    names(): Promise<string[]>;
    /** The last accepted definition of that agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined>;
    readyDigestOf(name: string): Promise<string | undefined>;
    markReady(name: string, digest: string): Promise<void>;
}

// Every agent the registry offers is published, whoever published it.
export interface PublishedAgents {
    listPublished(): Promise<{ name: string }[]>;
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
    /** Removes the workspace and the ready mark, and remembers the agent was deleted. */
    delete(name: string): Promise<void>;
}
