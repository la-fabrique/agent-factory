import type { Json } from '../../../shared/json.ts';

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
}

// The factory reads which values the IT entered, never a value.
export interface CompanyToolAccess {
    /** The variables of the company tool whose value the IT entered; none when it entered nothing. */
    enteredVariablesOf(tool: string): Promise<string[]>;
}
