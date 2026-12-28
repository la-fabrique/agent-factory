import { isJsonObject, type Json } from '../../../shared/json.ts';

const AGENT_LIST_FIELDS = ['sub_agents', 'handoffs'] as const;

// An agent only delegates to agents of the same file. Docker Agent also accepts a file or an OCI image, which it
// loads as early as the dry-run: their toolsets would escape the catalog check.
export function findExternalAgentReferences(definition: Json): string[] {
    if (!isJsonObject(definition) || !isJsonObject(definition.agents)) return [];
    const agents = definition.agents;
    return Object.entries(agents).flatMap(([agent, config]) =>
        referencesOf(config)
            .filter(reference => typeof reference !== 'string' || !Object.hasOwn(agents, reference))
            .map(
                reference =>
                    `agent « ${agent} » : « ${String(reference)} » n'est pas un agent de la définition ; seuls ses propres agents peuvent servir de sous-agents`
            )
    );
}

function referencesOf(config: Json): Json[] {
    if (!isJsonObject(config)) return [];
    const listed = AGENT_LIST_FIELDS.flatMap(field => {
        const value = config[field];
        return Array.isArray(value) ? value : [];
    });
    const forced = config.force_handoff ?? null;
    return forced === null ? listed : [...listed, forced];
}
