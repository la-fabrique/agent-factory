import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';

/** A toolset of the definition, as the agent gets it: an entry of `mcps:` it refers to is read in its place. */
export type DefinitionToolset = { declaredIn: string; toolset: JsonObject };

// Entries of `mcps:` that no agent refers to are included too: the saved file must not keep any access outside the
// company tools.
export function extractToolsets(definition: Json): DefinitionToolset[] {
    if (!isJsonObject(definition)) return [];
    const sharedServers = isJsonObject(definition.mcps) ? definition.mcps : {};
    const agents = isJsonObject(definition.agents) ? definition.agents : {};
    const referenced = new Set(Object.values(agents).flatMap(config => toolsetsOf(config).flatMap(({ ref }) => (typeof ref === 'string' ? [ref] : []))));
    const agentToolsets = Object.entries(agents).flatMap(([agent, config]) =>
        toolsetsOf(config).map(toolset => ({ declaredIn: `agent « ${agent} »`, toolset: resolved(toolset, sharedServers) }))
    );
    const unreferenced = Object.entries(sharedServers)
        .filter(([name]) => !referenced.has(name))
        .map(([name, server]) => ({ declaredIn: `section mcps « ${name} »`, toolset: isJsonObject(server) ? { type: 'mcp', ...server } : { type: 'mcp' } }));
    return [...agentToolsets, ...unreferenced];
}

function toolsetsOf(agentConfig: Json): JsonObject[] {
    if (!isJsonObject(agentConfig) || !Array.isArray(agentConfig.toolsets)) return [];
    return agentConfig.toolsets.filter(isJsonObject);
}

// What a toolset may add to the `mcps:` entry it refers to without changing the access it gets.
const ADDED_TO_REF = new Set(['type', 'tools', 'instruction']);

// A reference to another entry of `mcps:`, or to a catalog outside the file, stays a reference: no company tool
// matches it. So does a reference with access fields of its own: the check would see the entry's access while Docker
// Agent may run the toolset's.
function resolved(toolset: JsonObject, sharedServers: JsonObject): JsonObject {
    const { ref, ...rest } = toolset;
    if (toolset.type !== 'mcp' || typeof ref !== 'string') return toolset;
    if (Object.keys(rest).some(field => !ADDED_TO_REF.has(field))) return toolset;
    const shared = sharedServers[ref];
    if (!isJsonObject(shared) || shared.ref !== undefined) return toolset;
    return { ...rest, ...shared };
}
