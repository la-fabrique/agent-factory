import type { Json } from '../../../shared/json.ts';
import { type CompanyTool, type CompanyToolCatalog, checkToolsets, offeredFirst, outsideTeamsRefusals, variablesOf } from '../../catalog/index.ts';
import { extractToolsets, findDefinitionRefusals } from '../../definitions/index.ts';
import type { CompanyToolAccess } from './ports.ts';

// Checked each time an agent is about to run with the access of its tools, to be published or evaluated: the IT may
// have withdrawn a tool, kept it for other teams, or not entered its access yet, since the definition was accepted. The
// definition itself may have been accepted before the factory refused what it holds.
export class UsableCompanyTools {
    private readonly deps: { catalog: CompanyToolCatalog; access: CompanyToolAccess };

    constructor(deps: { catalog: CompanyToolCatalog; access: CompanyToolAccess }) {
        this.deps = deps;
    }

    /** The company tools the definition uses, or why the agent cannot run with them now. */
    async of(definition: Json, creatorTeams: string[]): Promise<CompanyTool[] | string> {
        const refused = findDefinitionRefusals(definition);
        if (refused.length > 0) return `the definition of the agent is no longer accepted (${refused.join('; ')})`;
        const toolsets = extractToolsets(definition);
        // A definition without a toolset needs nothing from the registry, and runs even when it is down.
        const { used, refusals } = checkToolsets(toolsets, toolsets.length === 0 ? [] : offeredFirst(await this.deps.catalog.list(), creatorTeams));
        if (refusals.length > 0) return `the agent uses a tool the IT no longer prepares (${refusals.join('; ')})`;
        const outsideTeams = outsideTeamsRefusals(used, creatorTeams);
        if (outsideTeams.length > 0) return `the agent uses a tool its creator's team no longer has (${outsideTeams.join('; ')})`;
        for (const tool of used) {
            const missing = await this.missingAccessOf(tool);
            if (missing.length > 0) return `the access of the tool « ${tool.title} » is missing: the IT has not entered ${missing.join(', ')}`;
        }
        return used;
    }

    private async missingAccessOf(tool: CompanyTool): Promise<string[]> {
        const variables = variablesOf(tool.toolset);
        if (variables.length === 0) return [];
        const entered = new Set(await this.deps.access.enteredVariablesOf(tool.name));
        return variables.filter(variable => !entered.has(variable));
    }
}
