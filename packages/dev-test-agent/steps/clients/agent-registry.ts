// The test runner stands in for the company's chat: it reads the agents it offers to a person from the agent registry,
// with that person's token, the token of each agent from the vault, and talks to the agent over AG-UI at the address
// its deployment gives. What a scenario cleans up or declares, it does as the company's publisher.
import { publisherToken, registryTokenOf } from './oidc.ts';

const registryUrl = process.env.AGENT_REGISTRY_URL ?? 'http://localhost:12122';
const vaultUrl = process.env.VAULT_URL ?? 'http://localhost:8200';
const vaultToken = process.env.VAULT_TOKEN ?? 'dev-chat-vault-token';

const AG_UI = 'AGUI';
const PUBLISHED_BY = 'la-fabrique.github.io/published-by';
// The published agents serve AG-UI on this port of their own host on the agents network.
const PUBLISHED_AGENT_PORT = 8084;
/** Who reads the registry when a step names no one: Paul, who builds the agents, as everyone else does. */
export const SOMEONE = 'paul';

/** A person of the development realm, by username, or the company's publisher. */
type Caller = string;
const PUBLISHER = 'publisher';

const registryBearerOf = (caller: Caller): Promise<string> => (caller === PUBLISHER ? publisherToken(PUBLISHER) : registryTokenOf(caller));

type Resource = {
    metadata?: { name?: string; annotations?: Record<string, string> };
    spec?: { targetRef?: { kind?: string; name?: string } };
    status?: { conditions?: { type?: string; status?: string }[]; runtime?: { endpoints?: { protocol?: string; url?: string }[] } };
};

async function registry(method: string, path: string, caller: Caller = PUBLISHER): Promise<Response> {
    const response = await fetch(new URL(path, registryUrl), { method, headers: { authorization: `Bearer ${await registryBearerOf(caller)}` } });
    if (!response.ok && response.status !== 404) throw new Error(`agent registry: HTTP ${response.status} at ${method} ${path}: ${await response.text()}`);
    return response;
}

async function readAll(path: string, caller: Caller = PUBLISHER): Promise<Resource[]> {
    const items: Resource[] = [];
    let cursor: string | undefined;
    do {
        const page = (await (
            await registry('GET', cursor ? `${path}${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}` : path, caller)
        ).json()) as {
            items?: Resource[];
            nextCursor?: string;
        };
        items.push(...(page.items ?? []));
        cursor = page.nextCursor || undefined;
    } while (cursor);
    return items;
}

const isReady = (deployment: Resource): boolean =>
    deployment.status?.conditions?.some(condition => condition.type === 'Ready' && condition.status === 'True') ?? false;

const agUiUrlOf = (deployment: Resource): string | undefined => deployment.status?.runtime?.endpoints?.find(e => e.protocol === AG_UI)?.url;

/** As the chat does for the person: one entry per ready deployment of an agent that gives an AG-UI address. */
export async function listOfferedAgents(person: string = SOMEONE): Promise<string[]> {
    return (await readAll('/v0/deployments', person)).flatMap(deployment => {
        const target = deployment.spec?.targetRef;
        return target?.kind === 'Agent' && target.name !== undefined && isReady(deployment) && agUiUrlOf(deployment) !== undefined ? [target.name] : [];
    });
}

// A deleted deployment answers 404 at once but keeps its name until the registry purges it: republishing earlier is refused.
async function untilDeploymentPurged(name: string): Promise<void> {
    for (let attempt = 0; attempt < 120; attempt++) {
        const remaining = await readAll('/v0/deployments?includeTerminating=true');
        if (!remaining.some(deployment => deployment.metadata?.name === name)) return;
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw new Error(`agent registry: deployment ${name} is still there`);
}

/** Withdraws every agent the factory published, and only those: the registry's own agents stay. */
export async function withdrawPublishedAgents(): Promise<void> {
    const published = (await readAll('/v0/agents')).flatMap(agent =>
        agent.metadata?.annotations?.[PUBLISHED_BY] === 'factory' && agent.metadata.name !== undefined ? [agent.metadata.name] : []
    );
    for (const name of published) {
        await registry('DELETE', `/v0/deployments/${name}`);
        await untilDeploymentPurged(name);
        await registry('DELETE', `/v0/agents/${name}/latest`);
    }
}

// Marks what the scenarios declared in the registry, so that the next scenario finds only the dev seeds again.
const APPLIED_BY_SCENARIO = 'la-fabrique.github.io/applied-by-scenario';
const TOOL_STATE = 'la-fabrique.github.io/tool-state';

/** As the company does once the tool is built: declares it with its URL, as a validated MCP server. */
export async function validateMcpServer(name: string): Promise<void> {
    const response = await fetch(new URL('/v0/apply', registryUrl), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await registryBearerOf(PUBLISHER)}` },
        body: JSON.stringify({
            apiVersion: 'ar.dev/v1alpha1',
            kind: 'MCPServer',
            metadata: { name, annotations: { [APPLIED_BY_SCENARIO]: 'true' } },
            spec: { remote: { type: 'streamable-http', url: `http://${name}.dev.internal/mcp` } }
        })
    });
    const body = (await response.json()) as { results?: { status?: string; error?: string }[] };
    if (!response.ok || body.results?.some(result => result.status === 'failed'))
        throw new Error(`agent registry: ${name} not validated: ${JSON.stringify(body)}`);
}

/** Removes the tools requested and the MCP servers validated by scenarios: the company's own servers stay. */
export async function removeScenarioMcpServers(): Promise<void> {
    const servers = (await readAll('/v0/mcpservers?latestOnly=true')).flatMap(server => {
        const { name, labels, annotations } = (server.metadata ?? {}) as Resource['metadata'] & { labels?: Record<string, string> };
        return name !== undefined && (labels?.[TOOL_STATE] !== undefined || annotations?.[APPLIED_BY_SCENARIO] !== undefined) ? [name] : [];
    });
    for (const name of servers) await registry('DELETE', `/v0/mcpservers/${name}/latest`);
}

async function tokenOf(agent: string): Promise<string> {
    const response = await fetch(`${vaultUrl}/v1/agent-tokens/${encodeURIComponent(agent)}`, { headers: { 'x-vault-token': vaultToken } });
    if (response.status !== 200) throw new Error(`vault: token of ${agent}: HTTP ${response.status}`);
    return ((await response.json()) as { data: { token: string } }).data.token;
}

async function agUiUrlOfAgent(agent: string, person: string): Promise<string> {
    const deployment = (await readAll('/v0/deployments', person)).find(d => d.spec?.targetRef?.name === agent && isReady(d));
    const url = deployment === undefined ? undefined : agUiUrlOf(deployment);
    if (url === undefined) throw new Error(`agent registry: no AG-UI address for ${agent}`);
    return url;
}

type RunEvent = { type?: string; messageId?: string; delta?: string; message?: string };

// The server streams the run as server-sent events, one JSON event per data line.
function eventsOf(stream: string): RunEvent[] {
    return stream.split('\n').flatMap(line => (line.startsWith('data:') ? [JSON.parse(line.slice('data:'.length)) as RunEvent] : []));
}

/** A turn of a conversation: the thread to send the next message in, and the texts of the reply. */
export type AgentReply = { threadId: string; texts: string[] };

// AG-UI RunAgentInput: the agent keeps the thread's history, the request only carries the new message.
export async function sendToAgent(agent: string, text: string, threadId: string = crypto.randomUUID(), person: string = SOMEONE): Promise<AgentReply> {
    const response = await fetch(await agUiUrlOfAgent(agent, person), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'text/event-stream', authorization: `Bearer ${await tokenOf(agent)}` },
        body: JSON.stringify({
            threadId,
            runId: crypto.randomUUID(),
            messages: [{ id: crypto.randomUUID(), role: 'user', content: text }],
            tools: [],
            context: [],
            forwardedProps: {}
        })
    });
    if (response.status !== 200) throw new Error(`agent ${agent}: HTTP ${response.status} ${await response.text()}`);
    const events = eventsOf(await response.text());
    const failure = events.find(event => event.type === 'RUN_ERROR');
    if (failure !== undefined) throw new Error(`agent ${agent}: ${failure.message}`);
    const texts = new Map<string, string>();
    for (const { type, messageId = '', delta = '' } of events) {
        if (type === 'TEXT_MESSAGE_CONTENT') texts.set(messageId, (texts.get(messageId) ?? '') + delta);
    }
    return { threadId, texts: [...texts.values()].filter(t => t !== '') };
}

// A published agent answers on its own host of the agents network, without the registry.
export async function isPublishedAgentRunning(agent: string): Promise<boolean> {
    return fetch(`http://agent-${agent}:${PUBLISHED_AGENT_PORT}/`, { signal: AbortSignal.timeout(5_000) }).then(
        () => true,
        () => false
    );
}
