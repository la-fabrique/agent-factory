import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';

// Where a Docker Agent `mcp` toolset gets its server from (Docker Agent docs, "Tool Configuration" page, MCP Tools).
export type McpServerSource =
    | { kind: 'remote'; url: string }
    | { kind: 'command'; command: string }
    | { kind: 'docker-catalog'; ref: string }
    | { kind: 'unknown-ref'; ref: string }
    | { kind: 'several-sources' }
    | { kind: 'unreadable' };

// `declaredIn` locates the server in the refusal reason ("agent « root »", "section mcps « rh »").
export type McpToolset = { declaredIn: string; source: McpServerSource };

const DOCKER_CATALOG_PREFIX = 'docker:';

// Entries of `mcps:` that no agent references are included too: the saved file must not keep any server outside
// the catalog.
export function extractMcpToolsets(definition: Json): McpToolset[] {
    if (!isJsonObject(definition)) return [];
    const sharedServers = isJsonObject(definition.mcps) ? definition.mcps : {};
    const referenced = new Set(referencesOf(definition.agents));
    const unreferenced = Object.entries(sharedServers).filter(([name]) => !referenced.has(name));
    return [...agentToolsets(definition.agents, sharedServers), ...sharedServerToolsets(unreferenced)];
}

function referencesOf(agents: Json | undefined): string[] {
    if (!isJsonObject(agents)) return [];
    return Object.values(agents).flatMap(config => toolsetsOf(config).flatMap(({ type, ref }) => (type === 'mcp' && typeof ref === 'string' ? [ref] : [])));
}

function agentToolsets(agents: Json | undefined, sharedServers: JsonObject): McpToolset[] {
    if (!isJsonObject(agents)) return [];
    return Object.entries(agents).flatMap(([agent, config]) =>
        toolsetsOf(config)
            .filter(toolset => toolset.type === 'mcp')
            .map(toolset => ({ declaredIn: `agent « ${agent} »`, source: sourceOf(toolset, sharedServers) }))
    );
}

function sharedServerToolsets(sharedServers: [string, Json][]): McpToolset[] {
    return sharedServers.map(([name, server]) => ({
        declaredIn: `section mcps « ${name} »`,
        source: isJsonObject(server) ? sourceOf(server, {}) : { kind: 'unreadable' }
    }));
}

function toolsetsOf(agentConfig: Json): JsonObject[] {
    if (!isJsonObject(agentConfig) || !Array.isArray(agentConfig.toolsets)) return [];
    return agentConfig.toolsets.filter(isJsonObject);
}

// An allowlist must not depend on reading order: a toolset that declares several sources is refused.
const SOURCE_FIELDS = ['remote', 'command', 'ref'] as const;

function sourceOf(server: JsonObject, sharedServers: JsonObject): McpServerSource {
    if (SOURCE_FIELDS.filter(field => server[field] !== undefined).length > 1) return { kind: 'several-sources' };
    const ref = server.ref;
    if (typeof ref === 'string') return sourceOfRef(ref, sharedServers);
    const remote = server.remote;
    if (isJsonObject(remote) && typeof remote.url === 'string') return { kind: 'remote', url: remote.url };
    if (typeof server.command === 'string') return { kind: 'command', command: server.command };
    return { kind: 'unreadable' };
}

function sourceOfRef(ref: string, sharedServers: JsonObject): McpServerSource {
    if (ref.startsWith(DOCKER_CATALOG_PREFIX)) return { kind: 'docker-catalog', ref };
    const shared = sharedServers[ref];
    // An entry of `mcps:` that points to another one is not followed: it is refused as unreadable.
    if (!isJsonObject(shared) || typeof shared.ref === 'string') return { kind: 'unknown-ref', ref };
    return sourceOf(shared, {});
}
