import { factoryTokenOf } from './oidc.ts';

export type ValidatedMcpServer = { name: string; title?: string; description?: string; toolset: Record<string, unknown> };

/** What the factory shows of a company tool: never its toolset, which holds its access. */
export type CompanyToolSummary = { name: string; title: string; description: string };

/** The factory of the platform, or the same one started without a chat, its agent registry or its agent deployer, or
 * publishing from an image whose agent never starts. */
export type Factory = 'with-chat' | 'without-chat' | 'without-registry' | 'without-deployer' | 'with-unstartable-agent';

/** The agent state the factory shows under each label of the scenarios. */
export const STATE_LABELS: Record<string, FactoryAgent['state']> = { 'In progress': 'in-progress', Draft: 'draft', Ready: 'ready', Published: 'published' };

export type FactoryAgent = {
    name: string;
    uid?: string;
    state: 'in-progress' | 'draft' | 'ready' | 'published';
    hasWorkspace: boolean;
    chatLink?: string;
    waitsFor: string[];
    blockedBy: string[];
    evaluation?: { passed: number; total: number; outOfDate: boolean };
    deactivation?: string;
};

/** One of Paul's examples, with its result once evaluated. */
export type EvaluatedExample = { question: string; expected: string; result?: { passed: boolean; reason?: string } };

export type Evaluation = { examples: EvaluatedExample[]; evaluated: boolean; outOfDate: boolean; passed: number; total: number };

export type RequestedTool = {
    name: string;
    title?: string;
    description: string;
    state: 'requested' | 'being-built' | 'refused' | 'validated';
    neededBy: string[];
};

/** A requested tool as the factory opens it, with what it lets anyone do with it. */
export type OpenedTool = { tool: RequestedTool; offers: { description: boolean; states: string[] } };

/** What the assistant is told by a factory tool: the text it reads, and the structured reply. */
export type ToolReply = { text: string; isError: boolean; content: Record<string, unknown> };

export type FactorySettings = { chatUrl?: string };

/** What an agent asks of Paul: change it, follow the tools it waits for, or check it on its examples. */
export type ToDo = { agent: string; action: 'change' | 'follow' | 'check'; tools?: string[] };

const factoryApiUrl = process.env.FACTORY_API_URL ?? 'http://localhost:8080';
const FACTORY_URLS: Record<Factory, string> = {
    'with-chat': factoryApiUrl,
    'without-chat': process.env.FACTORY_API_WITHOUT_CHAT_URL ?? 'http://localhost:8081',
    'without-registry': process.env.FACTORY_API_WITHOUT_REGISTRY_URL ?? 'http://localhost:8083',
    'without-deployer': process.env.FACTORY_API_WITHOUT_DEPLOYER_URL ?? 'http://localhost:8084',
    'with-unstartable-agent': process.env.FACTORY_API_WITH_UNSTARTABLE_AGENT_URL ?? 'http://localhost:8085'
};

// The factory's web app calls the API with Paul's token: the factory refuses any call without one.
const asPaul = (init: RequestInit = {}): Promise<RequestInit> => asPerson('paul', init);

async function asPerson(person: string, init: RequestInit = {}): Promise<RequestInit> {
    const headers = new Headers(init.headers);
    headers.set('authorization', `Bearer ${await factoryTokenOf(person)}`);
    return { ...init, headers };
}

export async function listValidatedMcpServers(): Promise<ValidatedMcpServer[]> {
    const content = await callAssistantTool('list_validated_mcp_servers', {});
    const servers = (content as { servers?: ValidatedMcpServer[] }).servers;
    if (!servers) throw new Error(`MCP tool: unexpected reply ${JSON.stringify(content)}`);
    return servers;
}

// The tool the assistant calls, called directly: the definition is accepted without an LLM turn.
export async function submitAgentDefinition(name: string, yaml: string): Promise<void> {
    const content = await callAssistantTool('submit_agent_definition', { name, yaml });
    if ((content as { status?: string }).status !== 'accepted') throw new Error(`definition refused: ${JSON.stringify(content)}`);
}

// The tool the assistant calls when Paul says the agent is ready, called directly.
export async function declareAgentReady(name: string): Promise<void> {
    const content = await callAssistantTool('declare_agent_ready', { name });
    if ((content as { status?: string }).status !== 'ready') throw new Error(`agent not declared ready: ${JSON.stringify(content)}`);
}

// What the factory's "Declare ready" button sends: undefined once declared, otherwise the reason the factory gives.
export async function declareAgentReadyInFactory(name: string): Promise<string | undefined> {
    const response = await fetch(`${factoryApiUrl}/api/agents/${encodeURIComponent(name)}/ready`, await asPaul({ method: 'POST' }));
    if (response.status === 200) return undefined;
    if (response.status === 409) return ((await response.json()) as { reason: string }).reason;
    throw new Error(`declare ready: HTTP ${response.status} ${await response.text()}`);
}

// What the factory's "Delete" button sends once Paul confirms: undefined once deleted, otherwise the reason the factory
// gives, a refusal or a registry that does not respond.
export async function deleteAgentInFactory(factory: Factory, name: string): Promise<string | undefined> {
    const response = await fetch(`${FACTORY_URLS[factory]}/api/agents/${encodeURIComponent(name)}`, await asPaul({ method: 'DELETE' }));
    if (response.status === 200) return undefined;
    const body = (await response.json()) as { reason?: string; error?: string };
    if (response.status === 409 && body.reason !== undefined) return body.reason;
    if (response.status === 503 && body.error !== undefined) return body.error;
    throw new Error(`delete agent: HTTP ${response.status} ${JSON.stringify(body)}`);
}

// The tool the assistant calls once Paul agrees to ask for a missing tool, called directly.
export async function requestTool(name: string, agent: string, description: string): Promise<void> {
    const reply = replyOf(await callTool(factoryApiUrl, 'request_tool', { name, agent, description }));
    if (reply.isError) throw new Error(`tool not requested: ${reply.text}`);
}

// The same tool, called for another creator: the factory reads their teams from the token the assistant relays.
export async function requestToolFor(person: string, request: { name: string; agent: string; description: string }): Promise<ToolReply> {
    return replyOf(await callTool(factoryApiUrl, 'request_tool', request, person));
}

export async function listToolRequests(): Promise<RequestedTool[]> {
    const response = await fetch(`${factoryApiUrl}/api/tool-requests`, await asPaul());
    if (response.status !== 200) throw new Error(`tool requests: HTTP ${response.status} ${await response.text()}`);
    return ((await response.json()) as { tools: OpenedTool[] }).tools.map(({ tool }) => tool);
}

export async function openToolRequest(name: string): Promise<OpenedTool> {
    const response = await fetch(toolRequestUrl(name), await asPaul());
    if (response.status !== 200) throw new Error(`tool request ${name}: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as OpenedTool;
}

/** What the factory's buttons and description field send for a requested tool. */
export async function changeToolRequest(name: string, change: { description: string } | { state: string }): Promise<void> {
    const response = await fetch(
        toolRequestUrl(name),
        await asPaul({ method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(change) })
    );
    if (response.status !== 200) throw new Error(`change of tool request ${name}: HTTP ${response.status} ${await response.text()}`);
}

const toolRequestUrl = (name: string): string => `${factoryApiUrl}/api/tool-requests/${encodeURIComponent(name)}`;

/** All the agents, or only those in one state. */
export async function listAgents(state?: FactoryAgent['state']): Promise<FactoryAgent[]> {
    const response = await fetch(`${factoryApiUrl}/api/agents${state === undefined ? '' : `?state=${state}`}`, await asPaul());
    if (response.status !== 200) throw new Error(`agents: HTTP ${response.status} ${await response.text()}`);
    return ((await response.json()) as { agents: FactoryAgent[] }).agents;
}

/** What the factory asks Paul to do, one line per agent. */
export async function listToDo(): Promise<ToDo[]> {
    const response = await fetch(`${factoryApiUrl}/api/to-do`, await asPaul());
    if (response.status !== 200) throw new Error(`to-do: HTTP ${response.status} ${await response.text()}`);
    return ((await response.json()) as { toDo: ToDo[] }).toDo;
}

// The factory notices a withdrawn tool only at its next round on the published agents.
const toolsCheckIntervalMs = Number(process.env.PUBLISHED_TOOLS_CHECK_INTERVAL_MS ?? 2000);
const DEACTIVATION_TIMEOUT_MS = 30_000;

// The reason is the factory's last write on a deactivated agent, after its withdrawal and its ready mark.
/** Waits until the factory shows why it deactivated the agent; false when it still does not at the deadline. */
export async function waitUntilDeactivated(name: string): Promise<boolean> {
    const deadline = Date.now() + toolsCheckIntervalMs + DEACTIVATION_TIMEOUT_MS;
    while (Date.now() < deadline) {
        if ((await listAgents()).find(agent => agent.name === name)?.deactivation !== undefined) return true;
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    return false;
}

/** Lets the factory run two rounds on the published agents' tools. */
export function waitForToolsCheck(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 2 * toolsCheckIntervalMs + 1000));
}

/** The state the factory shows for the agent, undefined when it does not list it. */
export async function findAgentState(name: string): Promise<FactoryAgent['state'] | undefined> {
    return (await listAgents()).find(agent => agent.name === name)?.state;
}

/** The company tools the factory shows Paul, or the reason it cannot list them. */
export async function listMcpServersInFactory(factory: Factory): Promise<{ servers: CompanyToolSummary[] } | { unavailable: string }> {
    const response = await fetch(`${FACTORY_URLS[factory]}/api/company-tools`, await asPaul());
    const body = (await response.json()) as { tools?: CompanyToolSummary[]; error?: string };
    if (response.status === 200 && body.tools !== undefined) return { servers: body.tools };
    if (response.status === 503 && body.error !== undefined) return { unavailable: body.error };
    throw new Error(`company tools: HTTP ${response.status} ${JSON.stringify(body)}`);
}

export async function readSettings(factory: Factory): Promise<FactorySettings> {
    const response = await fetch(`${FACTORY_URLS[factory]}/api/settings`, await asPaul());
    if (response.status !== 200) throw new Error(`settings: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as FactorySettings;
}

// The tool the assistant calls when Paul asks to publish, called directly on a factory the assistant does not reach:
// gives back the text the assistant would relay.
export async function publishAgentIn(factory: Factory, name: string, groups: string[] = []): Promise<string> {
    const result = await callTool(FACTORY_URLS[factory], 'publish_agent', groups.length > 0 ? { name, groups } : { name });
    return (result.content ?? []).map(item => item.text ?? '').join('\n');
}

// The tools the assistant calls to start an agent and write its workspace, called directly, without an LLM turn.
export async function startAgent(name: string): Promise<ToolReply> {
    return replyOf(await callTool(factoryApiUrl, 'start_agent', { name }));
}

export async function writeWorkspaceFile(agent: string, path: string, content: string): Promise<ToolReply> {
    return replyOf(await callTool(factoryApiUrl, 'write_workspace_file', { agent, path, content }));
}

/** The files the factory shows in the agent's workspace, undefined when it shows no workspace for it. */
export async function listWorkspaceFiles(agent: string): Promise<string[] | undefined> {
    const response = await fetch(`${factoryApiUrl}/api/agents/${encodeURIComponent(agent)}/files`, await asPaul());
    if (response.status === 404) return undefined;
    if (response.status !== 200) throw new Error(`workspace: HTTP ${response.status} ${await response.text()}`);
    return ((await response.json()) as { files: string[] }).files;
}

export async function readWorkspaceFile(agent: string, path: string): Promise<string> {
    const response = await fetch(workspaceFileUrl(agent, path), await asPaul());
    if (response.status !== 200) throw new Error(`workspace file: HTTP ${response.status} ${await response.text()}`);
    return ((await response.json()) as { content: string }).content;
}

export async function addExample(agent: string, question: string, expected: string): Promise<ToolReply> {
    return replyOf(await callTool(factoryApiUrl, 'add_example', { agent, question, expected }));
}

export async function evaluateAgent(agent: string): Promise<ToolReply> {
    return replyOf(await callTool(factoryApiUrl, 'evaluate_agent', { agent }));
}

export async function readEvaluation(agent: string): Promise<Evaluation> {
    const response = await fetch(`${factoryApiUrl}/api/agents/${encodeURIComponent(agent)}/evaluation`, await asPaul());
    if (response.status !== 200) throw new Error(`evaluation: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as Evaluation;
}

/** The HTTP statuses the factory answers to each way of changing a file: replacing, deleting, sending to it. */
export async function tryToChangeWorkspaceFile(agent: string, path: string): Promise<number[]> {
    const url = workspaceFileUrl(agent, path);
    const attempts = ['PUT', 'DELETE', 'POST', 'PATCH'].map(async method =>
        fetch(url, await asPaul({ method, body: method === 'DELETE' ? undefined : 'changed' }))
    );
    return (await Promise.all(attempts)).map(response => response.status);
}

const workspaceFileUrl = (agent: string, path: string): string =>
    `${factoryApiUrl}/api/agents/${encodeURIComponent(agent)}/files/${path.split('/').map(encodeURIComponent).join('/')}`;

function replyOf(result: ToolResult): ToolReply {
    return {
        text: (result.content ?? []).map(item => item.text ?? '').join('\n'),
        isError: result.isError === true,
        content: (result.structuredContent ?? {}) as Record<string, unknown>
    };
}

async function callAssistantTool(name: string, args: Record<string, string>): Promise<unknown> {
    const result = await callTool(factoryApiUrl, name, args);
    if (result.structuredContent === undefined) throw new Error(`MCP tool: unexpected reply ${JSON.stringify(result)}`);
    return result.structuredContent;
}

type ToolResult = { structuredContent?: unknown; content?: { text?: string }[]; isError?: boolean };

// As the assistant does for Paul: it relays his token, which the factory requires to know his teams.
async function callTool(baseUrl: string, name: string, args: Record<string, string | string[]>, person = 'paul'): Promise<ToolResult> {
    const response = await fetch(
        `${baseUrl}/mcp`,
        await asPerson(person, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
        })
    );
    if (response.status !== 200) throw new Error(`MCP tool: HTTP ${response.status} ${await response.text()}`);
    const body = (await response.json()) as { result?: ToolResult; error?: unknown };
    if (body.result === undefined) throw new Error(`MCP tool: unexpected reply ${JSON.stringify(body)}`);
    return body.result;
}
