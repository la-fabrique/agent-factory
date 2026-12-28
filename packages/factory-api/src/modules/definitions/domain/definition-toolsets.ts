import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';

/** A toolset of the definition, as the agent gets it: an entry of `mcps:` it refers to is read in its place. */
export type DefinitionToolset = { declaredIn: string; toolset: JsonObject };

// Root toolsets that no agent or skill uses, and entries of `mcps:` that no toolset refers to, are included too: the
// saved file must not keep any access outside the company tools.
export function extractToolsets(definition: Json): DefinitionToolset[] {
    if (!isJsonObject(definition)) return [];
    const sharedServers = isJsonObject(definition.mcps) ? definition.mcps : {};
    const agents = isJsonObject(definition.agents) ? definition.agents : {};
    const declared = [
        ...Object.entries(agents).flatMap(([agent, config]) => toolsetsOf(config).map(toolset => ({ declaredIn: `agent « ${agent} »`, toolset }))),
        ...rootToolsetsOf(definition)
    ];
    const referenced = new Set(declared.flatMap(({ toolset: { ref } }) => (typeof ref === 'string' && !isDockerCatalogReference(ref) ? [ref] : [])));
    const unreferenced = Object.entries(sharedServers)
        .filter(([name]) => !referenced.has(name))
        .map(([name, server]) => ({ declaredIn: `section mcps « ${name} »`, toolset: isJsonObject(server) ? { type: 'mcp', ...server } : { type: 'mcp' } }));
    return [...declared.map(({ declaredIn, toolset }) => ({ declaredIn, toolset: resolved(toolset, sharedServers) })), ...unreferenced];
}

// A flavor is a patch that can add any toolset or agent when the file is run with it: the checks only read the
// definition without its patches.
export const findFlavorRefusals = (definition: Json): string[] =>
    isJsonObject(definition) && definition.flavors !== undefined ? ['section flavors: a definition cannot have flavors, remove this section'] : [];

function rootToolsetsOf({ toolsets }: JsonObject): DefinitionToolset[] {
    if (!isJsonObject(toolsets)) return [];
    return Object.entries(toolsets).flatMap(([name, toolset]) => (isJsonObject(toolset) ? [{ declaredIn: `section toolsets « ${name} »`, toolset }] : []));
}

function toolsetsOf(agentConfig: Json): JsonObject[] {
    if (!isJsonObject(agentConfig) || !Array.isArray(agentConfig.toolsets)) return [];
    return agentConfig.toolsets.filter(isJsonObject);
}

// What a toolset may add to the `mcps:` entry it refers to without changing the access it gets.
const ADDED_TO_REF = new Set(['type', 'tools', 'instruction']);

// Docker Agent looks such a reference up in its public catalog, even when an entry of `mcps:` has the same name.
const isDockerCatalogReference = (ref: string): boolean => ref.startsWith('docker:');

// A reference to another entry of `mcps:`, or to a catalog outside the file, stays a reference: no company tool
// matches it. So does a reference with access fields of its own: the check would see the entry's access while Docker
// Agent may run the toolset's.
function resolved(toolset: JsonObject, sharedServers: JsonObject): JsonObject {
    const { ref, ...rest } = toolset;
    if (toolset.type !== 'mcp' || typeof ref !== 'string' || isDockerCatalogReference(ref)) return toolset;
    if (Object.keys(rest).some(field => !ADDED_TO_REF.has(field))) return toolset;
    const shared = sharedServers[ref];
    if (!isJsonObject(shared) || shared.ref !== undefined) return toolset;
    return { ...rest, ...shared };
}
