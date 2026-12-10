import type { Json } from '../../../shared/json.ts';

// none: no accepted definition; draft: not declared ready since its last definition.
export interface AgentReadiness {
    of(name: string): Promise<'none' | 'draft' | 'ready'>;
}

/** The definition a ready agent was declared ready with, parsed, and its digest. */
export interface AgentDefinitions {
    of(name: string): Promise<{ definition: Json; digest: string } | undefined>;
}

export type AgentDeployment = {
    name: string;
    /** The definition the agent runs: a new one restarts the agent. */
    digest: string;
    env: Record<string, string>;
    /** The agent's own LLM key, limited to these models, given in each of these variables. */
    llmKey: { env: string[]; models: string[] };
    /** Names of the agent registry's MCP servers the agent uses. */
    mcpServers: string[];
    /** The company's groups the chat offers the agent to; none: everyone. */
    groups: string[];
};

// Errors carry a reason in French, given back to the assistant as is.
export interface AgentRegistry {
    /** Who declared the agent of that name in the registry, undefined when no one did. */
    ownerOf(name: string): Promise<'factory' | 'other' | undefined>;
    /** Resolves once the agent answers with this deployment; an agent that does not answer is withdrawn. */
    deploy(deployment: AgentDeployment): Promise<void>;
}
