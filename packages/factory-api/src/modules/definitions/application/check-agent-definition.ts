import { type CompanyToolCatalog, checkToolsets, offeredFirst, outsideTeamsRefusals } from '../../catalog/index.ts';
import { findDefinitionRefusals } from '../domain/definition-refusals.ts';
import { extractToolsets } from '../domain/definition-toolsets.ts';
import type { DefinitionLoader, DefinitionParser } from './ports.ts';

type Dependencies = { catalog: CompanyToolCatalog; parser: DefinitionParser; loader: DefinitionLoader };

// Every other check runs before the dry-run: the dry-run would start a local MCP server (`command:`) and pull an OCI
// sub-agent.
export class CheckAgentDefinition {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** Why the definition is refused to a creator of these teams; empty when it is accepted. */
    async refusalsOf(yaml: string, creatorTeams: string[]): Promise<string[]> {
        const parsed = this.deps.parser.parse(yaml);
        if (!parsed.ok) return [parsed.reason];
        const { used, refusals } = checkToolsets(extractToolsets(parsed.value), offeredFirst(await this.deps.catalog.list(), creatorTeams));
        const unchecked = [...findDefinitionRefusals(parsed.value), ...refusals, ...outsideTeamsRefusals(used, creatorTeams)];
        if (unchecked.length > 0) return unchecked;
        const loaded = await this.deps.loader.load(yaml);
        return loaded.ok ? [] : [`Docker Agent refuse la définition : ${loaded.reason}`];
    }
}
