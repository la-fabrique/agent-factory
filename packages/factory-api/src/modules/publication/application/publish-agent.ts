import type { Json } from '../../../shared/json.ts';
import { type CompanyTool, type CompanyToolCatalog, checkToolsets, offeredFirst, outsideTeamsRefusals, variablesOf } from '../../catalog/index.ts';
import { extractToolsets } from '../../definitions/index.ts';
import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import { llmAccessOf } from '../domain/llm-access.ts';
import type {
    AgentDefinitions,
    AgentDeployer,
    AgentDeployment,
    AgentLock,
    AgentOwners,
    AgentReadiness,
    CompanyToolAccess,
    PublicationRecords,
    PublishedTool
} from './ports.ts';

/** The agent to publish, the groups it is offered to (none: everyone) and the teams of the creator who publishes it. */
export type Publication = { name: string; groups?: string[]; creatorTeams: string[] };

export type PublicationResult = { status: 'published'; name: string } | { status: 'refused'; reason: string };

type Dependencies = {
    readiness: AgentReadiness;
    definitions: AgentDefinitions;
    owners: AgentOwners;
    deployer: AgentDeployer;
    catalog: CompanyToolCatalog;
    access: CompanyToolAccess;
    records: PublicationRecords;
    lock: AgentLock;
    /** The company's groups an agent may be published for. */
    knownGroups: string[];
};

// Everything is checked before the deployer runs anything; the deployer gives the agent its secrets.
export class PublishAgent {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** The groups the agent may be published for, in the order the company lists them. */
    knownGroups(): string[] {
        return [...this.deps.knownGroups];
    }

    /** Republishing replaces the agent's groups. */
    execute(publication: Publication): Promise<PublicationResult> {
        return this.deps.lock.run(publication.name, () => this.publish(publication));
    }

    private async publish({ name, groups = [], creatorTeams }: Publication): Promise<PublicationResult> {
        const refusal = this.groupsRefusal(groups) ?? (await this.readinessRefusal(name)) ?? (await this.registryRefusal(name));
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const deployment = await this.deploymentOf(name, creatorTeams);
        if (typeof deployment === 'string') return { status: 'refused', reason: deployment };
        try {
            await this.deps.deployer.deploy({ ...deployment, tools: deployment.tools.map(tool => tool.name), groups: [...new Set(groups)] });
        } catch (error) {
            return { status: 'refused', reason: `l'agent n'a pas démarré : ${reasonOf(error)}` };
        }
        return this.recordPublished(name, deployment.tools);
    }

    // An agent whose company tools are not kept would keep running once the IT withdraws one of them.
    private async recordPublished(name: string, tools: PublishedTool[]): Promise<PublicationResult> {
        try {
            await this.deps.records.recordPublished(name, tools);
            return { status: 'published', name };
        } catch (error) {
            const lost = `la factory n'a pas pu garder ses outils (${reasonOf(error)})`;
            try {
                await this.deps.deployer.withdraw(name);
                return { status: 'refused', reason: `l'agent a été retiré : ${lost}` };
            } catch (withdrawal) {
                return { status: 'refused', reason: `l'agent tourne mais ${lost} et n'a pas pu être retiré (${reasonOf(withdrawal)}) : publiez-le à nouveau` };
            }
        }
    }

    private groupsRefusal(groups: string[]): string | undefined {
        const unknown = groups.filter(group => !this.deps.knownGroups.includes(group));
        if (unknown.length === 0) return undefined;
        const known = this.deps.knownGroups.length === 0 ? "aucun, l'agent est alors proposé à tout le monde" : this.deps.knownGroups.join(', ');
        return `groupe inconnu de la factory : ${unknown.join(', ')} (groupes possibles : ${known})`;
    }

    // Only a person decides that an agent can be published: the assistant cannot publish a draft.
    private async readinessRefusal(name: string): Promise<string | undefined> {
        if (!isValidAgentName(name)) return `nom d'agent invalide « ${name} » : ${AGENT_NAME_RULE}`;
        const readiness = await this.deps.readiness.of(name);
        if (readiness === 'none') return `aucune définition acceptée pour l'agent « ${name} » : soumettez-la d'abord`;
        if (readiness === 'draft') return `l'agent « ${name} » est en brouillon : il doit d'abord être déclaré prêt`;
        return undefined;
    }

    // An agent the factory did not publish (the assistant itself, another team's agent) is never replaced.
    private async registryRefusal(name: string): Promise<string | undefined> {
        try {
            if ((await this.deps.owners.ownerOf(name)) === 'other') {
                return `le nom « ${name} » est déjà pris par un agent de la plateforme que la factory n'a pas publié : choisissez un autre nom`;
            }
            return undefined;
        } catch (error) {
            return reasonOf(error);
        }
    }

    private async deploymentOf(name: string, creatorTeams: string[]): Promise<ToolsDeployment | string> {
        const ready = await this.deps.definitions.of(name);
        if (ready === undefined) return `définition de l'agent « ${name} » illisible`;
        const outcome = llmAccessOf(ready.definition);
        if (!outcome.ok) return `modèle de l'agent « ${name} » : ${outcome.reason}`;
        try {
            const tools = await this.companyToolsOf(ready.definition, creatorTeams);
            if (typeof tools === 'string') return tools;
            return { name, digest: ready.digest, llm: outcome.access, tools: tools.map(({ name, title }) => ({ name, title })) };
        } catch (error) {
            return reasonOf(error);
        }
    }

    // The tools are checked again: the IT may have withdrawn one, kept it for other teams, or not entered its access
    // yet, since the agent was declared ready.
    private async companyToolsOf(definition: Json, creatorTeams: string[]): Promise<CompanyTool[] | string> {
        const toolsets = extractToolsets(definition);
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

/** A deployment whose company tools keep their title, for the factory to name them once the IT withdraws one. */
type ToolsDeployment = Omit<AgentDeployment, 'groups' | 'tools'> & { tools: PublishedTool[] };

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
