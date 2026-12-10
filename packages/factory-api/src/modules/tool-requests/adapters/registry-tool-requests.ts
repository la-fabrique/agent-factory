import { type AgentRegistryAccess, callAgentRegistry } from '../../../shared/agent-registry-access.ts';
import type { ToolRegistry } from '../application/ports.ts';
import { isRequestState, type RequestedTool } from '../domain/requested-tool.ts';

// The company declares a validated tool as a remote streamable HTTP server without this label; a request has no URL
// yet, so the label is what tells it apart.
export const TOOL_STATE = 'la-fabrique.github.io/tool-state';
const NEEDED_BY = 'la-fabrique.github.io/needed-by';
const STREAMABLE_HTTP = 'streamable-http';
const MCP_SERVERS = '/v0/mcpservers';

type McpServerResource = {
    metadata?: { name?: unknown; labels?: Record<string, unknown>; annotations?: Record<string, unknown> };
    spec?: { title?: unknown; description?: unknown; remote?: { type?: unknown; url?: unknown } };
};

// The tools requested by the factory, kept as MCPServer resources of the agent registry.
export class RegistryToolRequests implements ToolRegistry {
    private readonly registry: AgentRegistryAccess;

    constructor(registry: AgentRegistryAccess) {
        this.registry = registry;
    }

    async listRequested(): Promise<RequestedTool[]> {
        const tools: RequestedTool[] = [];
        let cursor: string | undefined;
        do {
            const path = `${MCP_SERVERS}?latestOnly=true${cursor === undefined ? '' : `&cursor=${encodeURIComponent(cursor)}`}`;
            const page = (await this.call('GET', path)) as { items?: unknown[]; nextCursor?: unknown };
            if (!Array.isArray(page.items)) throw new Error("registre d'agents : réponse illisible (liste items attendue)");
            tools.push(...page.items.flatMap(item => toTool(item) ?? []).filter(tool => tool.state !== 'validated'));
            cursor = typeof page.nextCursor === 'string' && page.nextCursor !== '' ? page.nextCursor : undefined;
        } while (cursor !== undefined);
        return tools.sort((a, b) => a.name.localeCompare(b.name));
    }

    async find(name: string): Promise<RequestedTool | undefined> {
        const resource = await this.call('GET', `${MCP_SERVERS}/${encodeURIComponent(name)}/latest`, undefined);
        return resource === undefined ? undefined : toTool(resource);
    }

    // Applying replaces the whole resource: every field of the request is written back, never a URL.
    async save(tool: RequestedTool): Promise<void> {
        if (tool.state === 'validated') throw new Error(`l'outil « ${tool.name} » est validé : seule l'entreprise le déclare`);
        const resource = {
            apiVersion: 'ar.dev/v1alpha1',
            kind: 'MCPServer',
            metadata: { name: tool.name, labels: { [TOOL_STATE]: tool.state }, annotations: { [NEEDED_BY]: tool.neededBy.join(',') } },
            spec: { ...(tool.title === undefined ? {} : { title: tool.title }), description: tool.description, source: {} }
        };
        const { results } = ((await this.call('POST', '/v0/apply', resource)) ?? {}) as { results?: { status?: string; error?: string }[] };
        // The registry answers 200 even when it refuses the document: the refusal is in its results.
        const failure = results?.find(result => result.status === 'failed');
        if (failure !== undefined) throw new Error(`registre d'agents : outil « ${tool.name} » refusé (${failure.error ?? 'sans motif'})`);
    }

    /** undefined: the registry has nothing at that path. */
    private async call(method: string, path: string, body?: unknown): Promise<unknown> {
        const response = await callAgentRegistry(this.registry, path, {
            method,
            ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        });
        if (response === undefined) throw new Error("registre d'agents injoignable");
        if (method === 'GET' && response.status === 404) return undefined;
        if (!response.ok) throw new Error(`registre d'agents indisponible (HTTP ${response.status})`);
        return response.json();
    }
}

function toTool(item: unknown): RequestedTool | undefined {
    const { metadata, spec } = (typeof item === 'object' && item !== null ? item : {}) as McpServerResource;
    const name = metadata?.name;
    if (typeof name !== 'string') return undefined;
    const state = stateOf(metadata?.labels?.[TOOL_STATE], spec?.remote);
    if (state === undefined) return undefined;
    const neededBy = metadata?.annotations?.[NEEDED_BY];
    return {
        name,
        ...(typeof spec?.title === 'string' && spec.title !== '' ? { title: spec.title } : {}),
        description: typeof spec?.description === 'string' ? spec.description : '',
        state,
        neededBy: typeof neededBy === 'string' ? neededBy.split(',').filter(agent => agent !== '') : []
    };
}

// A labelled server is a request, even with a URL; without a label, only a reachable server is a validated tool.
function stateOf(label: unknown, remote: { type?: unknown; url?: unknown } | undefined): RequestedTool['state'] | undefined {
    if (label !== undefined) return isRequestState(label) ? label : undefined;
    return remote?.type === STREAMABLE_HTTP && typeof remote.url === 'string' ? 'validated' : undefined;
}
