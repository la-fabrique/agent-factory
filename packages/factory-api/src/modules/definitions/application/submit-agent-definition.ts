import { type CompanyToolCatalog, checkToolsets } from '../../catalog/index.ts';
import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import { findExternalAgentReferences } from '../domain/agent-references.ts';
import { extractToolsets } from '../domain/definition-toolsets.ts';
import type { DefinitionLoader, DefinitionParser, DefinitionStore } from './ports.ts';

export type Submission = { name: string; yaml: string };

export type SubmissionResult = { status: 'accepted'; name: string } | { status: 'refused'; reasons: string[] };

type Dependencies = {
    catalog: CompanyToolCatalog;
    parser: DefinitionParser;
    loader: DefinitionLoader;
    store: DefinitionStore;
};

// The name, sub-agent and company tool checks run before the dry-run: the dry-run would start a local MCP server
// (`command:`) and pull an OCI sub-agent. Until the factory knows which creator the assistant acts for, a definition
// may use the tools the IT prepared for any team.
export class SubmitAgentDefinition {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute({ name, yaml }: Submission): Promise<SubmissionResult> {
        if (!isValidAgentName(name)) return refused(`nom « ${name} » invalide : ${AGENT_NAME_RULE}`);
        const parsed = this.deps.parser.parse(yaml);
        if (!parsed.ok) return refused(parsed.reason);
        const unchecked = [
            ...findExternalAgentReferences(parsed.value),
            ...checkToolsets(extractToolsets(parsed.value), await this.deps.catalog.list()).refusals
        ];
        if (unchecked.length > 0) return { status: 'refused', reasons: unchecked };
        const loaded = await this.deps.loader.load(yaml);
        if (!loaded.ok) return refused(`Docker Agent refuse la définition : ${loaded.reason}`);
        await this.deps.store.save(name, yaml);
        return { status: 'accepted', name };
    }
}

const refused = (reason: string): SubmissionResult => ({ status: 'refused', reasons: [reason] });
