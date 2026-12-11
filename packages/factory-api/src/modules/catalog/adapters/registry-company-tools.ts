import { type AgentRegistryAccess, callAgentRegistry } from '../../../shared/agent-registry-access.ts';
import { isJsonObject, type Json } from '../../../shared/json.ts';
import { TOOL_STATE_LABEL } from '../../tool-requests/index.ts';
import type { CompanyToolCatalog } from '../application/ports.ts';
import type { CompanyTool } from '../domain/company-tool.ts';

// The latest tag only: an older tag of a tool stays in the registry but is not the one the IT offers.
const COMPANY_TOOLS_PATH = '/v0/companytools?latestOnly=true';
const TEAMS_ANNOTATION = 'la-fabrique.github.io/groups';

// Reads the CompanyTool resources of the agent registry. A tool still requested is left out, even once it has a
// toolset: the IT has not prepared it yet.
export class RegistryCompanyTools implements CompanyToolCatalog {
    private readonly registry: AgentRegistryAccess;

    constructor(registry: AgentRegistryAccess) {
        this.registry = registry;
    }

    async list(): Promise<CompanyTool[]> {
        const tools: CompanyTool[] = [];
        let cursor: string | undefined;
        do {
            const path = cursor === undefined ? COMPANY_TOOLS_PATH : `${COMPANY_TOOLS_PATH}&cursor=${encodeURIComponent(cursor)}`;
            const page = await this.page(path);
            tools.push(...page.items.flatMap(toCompanyTool));
            cursor = page.nextCursor;
        } while (cursor !== undefined);
        return tools;
    }

    private async page(path: string): Promise<{ items: Json[]; nextCursor?: string }> {
        const response = await callAgentRegistry(this.registry, path);
        if (response === undefined) throw new Error("registre d'agents injoignable");
        if (!response.ok) throw new Error(`registre d'agents indisponible (HTTP ${response.status})`);
        const body = (await response.json()) as Json;
        if (!isJsonObject(body) || !Array.isArray(body.items)) throw new Error("registre d'agents : réponse illisible (liste items attendue)");
        const nextCursor = typeof body.nextCursor === 'string' && body.nextCursor !== '' ? body.nextCursor : undefined;
        return { items: body.items, nextCursor };
    }
}

function toCompanyTool(item: Json): CompanyTool[] {
    if (!isJsonObject(item) || !isJsonObject(item.metadata) || !isJsonObject(item.spec)) return [];
    const { metadata, spec } = item;
    const labels = isJsonObject(metadata.labels) ? metadata.labels : {};
    if (labels[TOOL_STATE_LABEL] !== undefined) return [];
    if (typeof metadata.name !== 'string' || !isJsonObject(spec.toolset)) return [];
    const annotations = isJsonObject(metadata.annotations) ? metadata.annotations : {};
    const teams = annotations[TEAMS_ANNOTATION];
    return [
        {
            name: metadata.name,
            title: typeof spec.title === 'string' && spec.title !== '' ? spec.title : metadata.name,
            description: typeof spec.description === 'string' ? spec.description : '',
            toolset: spec.toolset,
            teams:
                typeof teams === 'string'
                    ? teams
                          .split(',')
                          .map(team => team.trim())
                          .filter(team => team !== '')
                    : []
        }
    ];
}
