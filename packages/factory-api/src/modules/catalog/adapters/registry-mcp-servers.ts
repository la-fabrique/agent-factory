import { type AgentRegistryAccess, callAgentRegistry } from '../../../shared/agent-registry-access.ts';
import { TOOL_STATE_LABEL } from '../../tool-requests/index.ts';
import type { ValidatedMcpCatalog } from '../application/ports.ts';
import type { ValidatedMcpServer } from '../domain/validated-mcp-server.ts';

// The latest tag only: an older tag of a server stays in the registry but is not the one the company offers.
const MCP_SERVERS_PATH = '/v0/mcpservers?latestOnly=true';
// A produced agent reaches its tools by this transport alone.
const STREAMABLE_HTTP = 'streamable-http';

type McpServerResource = {
    metadata?: { name?: unknown; labels?: Record<string, unknown> };
    spec?: { title?: unknown; description?: unknown; remote?: { type?: unknown; url?: unknown } };
};

// Reads the MCPServer resources of the agent registry. Only remote streamable HTTP servers are kept: a bundled one is
// not running for an agent to reach. A tool still requested is left out, even once it has a URL: the company has not
// validated it yet.
export class RegistryMcpServers implements ValidatedMcpCatalog {
    private readonly registry: AgentRegistryAccess;

    constructor(registry: AgentRegistryAccess) {
        this.registry = registry;
    }

    async list(): Promise<ValidatedMcpServer[]> {
        const servers: ValidatedMcpServer[] = [];
        let cursor: string | undefined;
        do {
            const path = cursor === undefined ? MCP_SERVERS_PATH : `${MCP_SERVERS_PATH}&cursor=${encodeURIComponent(cursor)}`;
            const page = await this.page(path);
            servers.push(...page.items.flatMap(toValidatedServer));
            cursor = page.nextCursor;
        } while (cursor !== undefined);
        return servers;
    }

    private async page(path: string): Promise<{ items: unknown[]; nextCursor?: string }> {
        const response = await callAgentRegistry(this.registry, path);
        if (response === undefined) throw new Error("registre d'agents injoignable");
        if (!response.ok) throw new Error(`registre d'agents indisponible (HTTP ${response.status})`);
        const body: unknown = await response.json();
        if (typeof body !== 'object' || body === null || !('items' in body) || !Array.isArray(body.items)) {
            throw new Error("registre d'agents : réponse illisible (liste items attendue)");
        }
        const nextCursor = 'nextCursor' in body && typeof body.nextCursor === 'string' && body.nextCursor !== '' ? body.nextCursor : undefined;
        return { items: body.items, nextCursor };
    }
}

function toValidatedServer(item: unknown): ValidatedMcpServer[] {
    const { metadata, spec } = (typeof item === 'object' && item !== null ? item : {}) as McpServerResource;
    const name = metadata?.name;
    const remote = spec?.remote;
    if (metadata?.labels?.[TOOL_STATE_LABEL] !== undefined) return [];
    if (typeof name !== 'string' || remote?.type !== STREAMABLE_HTTP || typeof remote.url !== 'string') return [];
    return [
        {
            name,
            ...(typeof spec?.title === 'string' && spec.title !== '' ? { title: spec.title } : {}),
            ...(typeof spec?.description === 'string' && spec.description !== '' ? { description: spec.description } : {}),
            url: remote.url
        }
    ];
}
