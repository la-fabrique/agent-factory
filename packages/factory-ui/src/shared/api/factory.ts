// Copy of the factory-api read contract: a package does not import another package.
import { call, failureOf } from './http.ts';

export type AgentState = 'in-progress' | 'draft' | 'ready' | 'published';

/** chatLink: the chat page that opens a new conversation with the agent, for a published agent. */
export type Agent = { name: string; state: AgentState; chatLink?: string };

export type McpServer = { name: string; description?: string; url: string };

/** chatUrl: the company's chat, absent when none is configured. */
export type FactorySettings = { chatUrl?: string };

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await call(path, init);
    if (!response.ok) throw new Error(await failureOf(response));
    return (await response.json()) as T;
}

export async function listAgents(): Promise<Agent[]> {
    return (await readJson<{ agents: Agent[] }>('/api/agents')).agents;
}

export async function declareAgentReady(name: string): Promise<void> {
    await readJson(`/api/agents/${encodeURIComponent(name)}/ready`, { method: 'POST' });
}

/** The files the assistant wrote in the agent's workspace, paths relative to it. */
export async function listWorkspaceFiles(agent: string): Promise<string[]> {
    return (await readJson<{ files: string[] }>(`/api/agents/${encodeURIComponent(agent)}/files`)).files;
}

export async function readWorkspaceFile(agent: string, path: string): Promise<string> {
    const filePath = path.split('/').map(encodeURIComponent).join('/');
    return (await readJson<{ content: string }>(`/api/agents/${encodeURIComponent(agent)}/files/${filePath}`)).content;
}

export async function listMcpServers(): Promise<McpServer[]> {
    return (await readJson<{ servers: McpServer[] }>('/api/mcp-servers')).servers;
}

export async function readSettings(): Promise<FactorySettings> {
    return readJson<FactorySettings>('/api/settings');
}
