// Copy of the factory-api read contract: a package does not import another package.
import { call, failureOf } from './http.ts';

export const AGENT_STATES = ['in-progress', 'draft', 'ready', 'published'] as const;

export type AgentState = (typeof AGENT_STATES)[number];

/** How many of the agent's examples passed its last evaluation; out of date once its definition or an example changed. */
export type EvaluationMark = { passed: number; total: number; outOfDate: boolean };

/**
 * hasWorkspace: whether the factory has a page for it; false for an agent published without the factory.
 * chatLink: the chat page that opens a new conversation with the agent, for a published agent.
 * waitsFor: the requested tools it waits for; blockedBy: those among them that were refused.
 * evaluation: absent until the agent is evaluated.
 * newVersion: the definition a published agent will run once published again; absent when it runs its last one.
 */
export type Agent = {
    name: string;
    state: AgentState;
    hasWorkspace: boolean;
    chatLink?: string;
    waitsFor: string[];
    blockedBy: string[];
    evaluation?: EvaluationMark;
    newVersion?: 'draft' | 'ready';
};

/** One of Paul's examples, with its result once evaluated. */
export type EvaluatedExample = { question: string; expected: string; result?: { passed: boolean; reason?: string } };

export type Evaluation = EvaluationMark & { examples: EvaluatedExample[]; evaluated: boolean };

export type ToolRequestState = 'requested' | 'being-built' | 'refused' | 'validated';

/** Only the company validates a tool: the factory never moves one to validated. */
export type ToolRequestMove = Exclude<ToolRequestState, 'validated'>;

/** A tool agents wait for, and what anyone can do with it: change its description, move it to one of these states. */
export type ToolRequest = {
    tool: { name: string; title?: string; description: string; state: ToolRequestState; neededBy: string[] };
    offers: { description: boolean; states: ToolRequestMove[] };
};

/** A tool the IT prepared for one of Paul's teams: the factory never shows its access. */
export type CompanyTool = { name: string; title: string; description: string };

/** One of the company's other apps. icon is a Lucide icon name; label.key names a text the company may add. */
export type AppLink = { label: { key: string; fallback?: string }; url: string; icon?: string; newTab?: boolean };

/**
 * chatUrl: the company's chat, absent when none is configured. evaluation: whether an evaluator is attached to the
 * factory. appLinks: the other apps meant for the person. All absent until read.
 */
export type FactorySettings = { chatUrl?: string; evaluation?: boolean; appLinks?: AppLink[] };

async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await call(path, init);
    if (!response.ok) throw new Error(await failureOf(response));
    return (await response.json()) as T;
}

/** All the agents, or only those in one state. */
export async function listAgents(state?: AgentState): Promise<Agent[]> {
    return (await readJson<{ agents: Agent[] }>(state === undefined ? '/api/agents' : `/api/agents?state=${state}`)).agents;
}

/** What an agent asks of its creator: change it, follow the tools it waits for, or check it on its examples. */
export type ToDo = { agent: string; action: 'change' | 'follow'; tools: string[] } | { agent: string; action: 'check'; evaluation?: EvaluationMark };

export async function listToDo(): Promise<ToDo[]> {
    return (await readJson<{ toDo: ToDo[] }>('/api/to-do')).toDo;
}

export async function declareAgentReady(name: string): Promise<void> {
    await readJson(`/api/agents/${encodeURIComponent(name)}/ready`, { method: 'POST' });
}

/** Final: the workspace goes, and a published agent leaves the platform and the chat. */
export async function deleteAgent(name: string): Promise<void> {
    await readJson(`/api/agents/${encodeURIComponent(name)}`, { method: 'DELETE' });
}

export async function readEvaluation(agent: string): Promise<Evaluation> {
    return readJson<Evaluation>(`/api/agents/${encodeURIComponent(agent)}/evaluation`);
}

/** The files the assistant wrote in the agent's workspace, paths relative to it. */
export async function listWorkspaceFiles(agent: string): Promise<string[]> {
    return (await readJson<{ files: string[] }>(`/api/agents/${encodeURIComponent(agent)}/files`)).files;
}

export async function readWorkspaceFile(agent: string, path: string): Promise<string> {
    const filePath = path.split('/').map(encodeURIComponent).join('/');
    return (await readJson<{ content: string }>(`/api/agents/${encodeURIComponent(agent)}/files/${filePath}`)).content;
}

/** The tools of Paul's teams. */
export async function listCompanyTools(): Promise<CompanyTool[]> {
    return (await readJson<{ tools: CompanyTool[] }>('/api/company-tools')).tools;
}

/** A tool of Paul's teams, and the agents that use it. */
export async function openCompanyTool(name: string): Promise<{ tool: CompanyTool; agents: string[] }> {
    return readJson<{ tool: CompanyTool; agents: string[] }>(`/api/company-tools/${encodeURIComponent(name)}`);
}

export async function listAgentTools(agent: string): Promise<CompanyTool[]> {
    return (await readJson<{ tools: CompanyTool[] }>(`/api/agents/${encodeURIComponent(agent)}/tools`)).tools;
}

export async function listToolRequests(): Promise<ToolRequest[]> {
    return (await readJson<{ tools: ToolRequest[] }>('/api/tool-requests')).tools;
}

export async function changeToolRequest(name: string, change: { description: string } | { state: ToolRequestMove }): Promise<void> {
    await readJson(`/api/tool-requests/${encodeURIComponent(name)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(change)
    });
}

export async function readSettings(): Promise<FactorySettings> {
    return readJson<FactorySettings>('/api/settings');
}
