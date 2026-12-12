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
    /** The definition the agent runs: a new one restarts the agent. */
    digest: string;
    /** The agent's own LLM key is limited to these models. */
    llm: { provider: string; models: string[] };
    /** Names of the company tools the agent uses: the deployer gives it their access. */
    tools: string[];
    /** The company's groups the chat offers the agent to; none: everyone. */
    groups: string[];
};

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

// Kept by the factory beside the workspaces: the registry tells which agents run, not with which company tools.
export interface PublicationRecords {
    /** Replaces what was kept of the agent, a deactivation included. */
    recordPublished(name: string, tools: PublishedTool[]): Promise<void>;
    /** Every agent recorded as published, with the company tools it was published with. */
    published(): Promise<Map<string, PublishedTool[]>>;
    /** Replaces the agent's company tools with why the factory withdrew it. */
    recordDeactivated(name: string, reason: string): Promise<void>;
    /** Why the factory withdrew the agent, undefined when it did not. */
    deactivationOf(name: string): Promise<string | undefined>;
    forget(name: string): Promise<void>;
}

export interface ReadyMarks {
    /** Nothing to do when the agent was not ready. */
    erase(name: string): Promise<void>;
}
