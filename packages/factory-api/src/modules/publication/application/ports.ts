import type { Json } from '../../../shared/json.ts';
import type { PublishedTool } from '../domain/withdrawn-tools.ts';

export type { PublishedTool };

// none: no accepted definition; draft: not declared ready since its last definition.
export interface AgentReadiness {
    of(name: string): Promise<'none' | 'draft' | 'ready'>;
}

/** The definition a ready agent was declared ready with, parsed, and its digest. */
export interface AgentDefinitions {
    of(name: string): Promise<{ definition: Json; digest: string } | undefined>;
}

/** What the factory asks the deployer to run: names and references only, never a secret. */
export type AgentDeployment = {
    name: string;
    /** The published version the agent runs, by the digest of its files: a new one restarts the agent. */
    version: string;
    /** The agent's own LLM key is limited to these models. */
    llm: { provider: string; models: string[] };
    /** Names of the company tools the agent uses: the deployer gives it their access. */
    tools: string[];
    /** The company's groups the chat offers the agent to; none: everyone. */
    groups: string[];
};

// The published agent runs a copy of its workspace: a new draft never reaches it.
export interface AgentVersions {
    /** Copies the workspace as a version and gives the digest of its files; fails when the copy does not hold the
     * definition declared ready under that digest. */
    freeze(name: string, readyDigest: string): Promise<string>;
}

// Errors carry a reason in French, given back to the assistant as is.
export interface AgentOwners {
    /** Who declared the agent of that name in the agent registry, undefined when no one did. */
    ownerOf(name: string): Promise<'factory' | 'other' | undefined>;
}

// Errors carry a reason in French, given back to the assistant as is.
export interface AgentDeployer {
    /** Resolves once the agent answers with this deployment and the chat offers it. */
    deploy(deployment: AgentDeployment): Promise<void>;
    /** Stops the agent and removes it from the chat; nothing to do when it is not there. */
    withdraw(name: string): Promise<void>;
}

// The factory reads which values the IT entered, never a value.
export interface CompanyToolAccess {
    /** The variables of the company tool whose value the IT entered; none when it entered nothing. */
    enteredVariablesOf(tool: string): Promise<string[]>;
}

// Kept by the factory with the workspaces, and deleted with them: the registry tells which agents run, not with which company tools.
export interface PublicationRecords {
    /** Replaces what was kept of the agent, a deactivation included. The digest is unknown for an agent tracked after
     * its publication. */
    recordPublished(name: string, tools: PublishedTool[], digest?: string): Promise<void>;
    /** Every agent recorded as published, with the company tools it was published with. */
    published(): Promise<Map<string, PublishedTool[]>>;
    /** The company tools the agent was published with, undefined when it is not recorded as published. */
    toolsOf(name: string): Promise<PublishedTool[] | undefined>;
    /** Replaces the agent's company tools with why the factory withdrew it, and makes it a draft again. */
    recordDeactivated(name: string, reason: string): Promise<void>;
    /** Why the factory withdrew the agent, undefined when it did not. */
    deactivationOf(name: string): Promise<string | undefined>;
    /** Whether anything is kept of the agent, its company tools or a deactivation. */
    isKept(name: string): Promise<boolean>;
}

// The catalog leaves out a tool still requested or whose latest tag is unreadable: neither means the IT withdrew it.
export interface DeclaredCompanyTools {
    /** The names of every company tool the registry still holds, whatever its state: the IT withdraws one by deleting it. */
    names(): Promise<Set<string>>;
}

export interface AgentLock {
    /** Runs the task once no other publication, deletion or deactivation of the agent runs. held aborts when the lock is
     * lost: the task checks it before each change, and one it stops starts over from the beginning. */
    run<T>(name: string, task: (held: AbortSignal) => Promise<T>): Promise<T>;
}

/** The agents the registry offers, whoever published them. */
export interface PublishedAgents {
    listPublished(): Promise<{ name: string }[]>;
}

// An agent published before the factory recorded what it published: its last accepted definition is the closest to
// what it runs.
/** The agent's last accepted definition, parsed; undefined when none is readable. */
export interface LastDefinitions {
    of(name: string): Promise<Json | undefined>;
}
