import { type CompanyTool, type CompanyToolCatalog, type CompanyToolSummary, checkToolsets, summaryOf } from '../../catalog/index.ts';
import { extractToolsets } from '../domain/definition-toolsets.ts';
import type { AgentDrafts, DefinitionParser } from './ports.ts';

type Dependencies = { catalog: CompanyToolCatalog; parser: DefinitionParser; drafts: AgentDrafts };

// The registry does not know which agent uses which company tool: the factory reads it from each agent's last
// accepted definition.
export class ReadAgentTools {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** The company tools the agent uses; undefined for an agent the factory does not keep. */
    async toolsOf(agent: string): Promise<CompanyToolSummary[] | undefined> {
        if (!(await this.deps.drafts.names()).includes(agent)) return undefined;
        return (await this.usedBy(agent, await this.deps.catalog.list())).map(summaryOf);
    }

    /** The agents whose definition uses the company tool. */
    async agentsUsing(tool: string): Promise<string[]> {
        const [names, tools] = await Promise.all([this.deps.drafts.names(), this.deps.catalog.list()]);
        const users = await Promise.all(names.map(async agent => ((await this.usedBy(agent, tools)).some(used => used.name === tool) ? [agent] : [])));
        return users.flat().sort();
    }

    private async usedBy(agent: string, tools: CompanyTool[]): Promise<CompanyTool[]> {
        const yaml = await this.deps.drafts.draftOf(agent);
        const parsed = yaml === undefined ? undefined : this.deps.parser.parse(yaml);
        return parsed?.ok ? checkToolsets(extractToolsets(parsed.value), tools).used : [];
    }
}
