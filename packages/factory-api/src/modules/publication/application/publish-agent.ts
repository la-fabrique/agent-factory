import type { CompanyToolCatalog } from '../../catalog/index.ts';
import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import { llmAccessOf } from '../domain/llm-access.ts';
import type {
    AgentDefinitions,
    AgentDeployer,
    AgentDeployment,
    AgentLock,
    AgentOwners,
    AgentReadiness,
    AgentVersions,
    CompanyToolAccess,
    PublicationRecords,
    PublishedTool
} from './ports.ts';
import { UsableCompanyTools } from './usable-company-tools.ts';

/** The agent to publish, the groups it is offered to (none: everyone) and the teams of the creator who publishes it. */
export type Publication = { name: string; groups?: string[]; creatorTeams: string[] };

export type PublicationResult = { status: 'published'; name: string } | { status: 'refused'; reason: string };

type Dependencies = {
    readiness: AgentReadiness;
    definitions: AgentDefinitions;
    versions: AgentVersions;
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
    private readonly usableTools: UsableCompanyTools;

    constructor(deps: Dependencies) {
        this.deps = deps;
        this.usableTools = new UsableCompanyTools(deps);
    }

    /** The groups the agent may be published for, in the order the company lists them. */
    knownGroups(): string[] {
        return [...this.deps.knownGroups];
    }

    /** Republishing replaces the agent's groups. */
    execute(publication: Publication): Promise<PublicationResult> {
        return this.deps.lock.run(publication.name, held => this.publish(publication, held));
    }

    private async publish({ name, groups = [], creatorTeams }: Publication, held: AbortSignal): Promise<PublicationResult> {
        const refusal = this.groupsRefusal(groups) ?? (await this.readinessRefusal(name)) ?? (await this.registryRefusal(name));
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const ready = await this.readyAgentOf(name, creatorTeams);
        if (typeof ready === 'string') return { status: 'refused', reason: ready };
        const frozen = await this.freezeVersion(name, ready.digest);
        if ('refusal' in frozen) return { status: 'refused', reason: frozen.refusal };
        const { llm, tools } = ready;
        held.throwIfAborted();
        try {
            await this.deps.deployer.deploy({ name, version: frozen.version, llm, tools: tools.map(tool => tool.name), groups: [...new Set(groups)] });
        } catch (error) {
            return { status: 'refused', reason: `l'agent n'a pas démarré : ${reasonOf(error)}` };
        }
        // Another action may have deleted or withdrawn the agent since: started over, the publication checks it all again.
        held.throwIfAborted();
        return this.recordPublished(name, tools, ready.digest);
    }

    // Before the deployer is called: it mounts that version, never the workspace the assistant keeps changing.
    private async freezeVersion(name: string, readyDigest: string): Promise<{ version: string } | { refusal: string }> {
        try {
            return { version: await this.deps.versions.freeze(name, readyDigest) };
        } catch (error) {
            return { refusal: `la version publiée de l'agent n'a pas pu être gardée : ${reasonOf(error)}` };
        }
    }

    // An agent whose company tools are not kept would keep running once the IT withdraws one of them.
    private async recordPublished(name: string, tools: PublishedTool[], digest: string): Promise<PublicationResult> {
        try {
            await this.deps.records.recordPublished(name, tools, digest);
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

    private async readyAgentOf(name: string, creatorTeams: string[]): Promise<ReadyAgent | string> {
        const ready = await this.deps.definitions.of(name);
        if (ready === undefined) return `définition de l'agent « ${name} » illisible`;
        const outcome = llmAccessOf(ready.definition);
        if (!outcome.ok) return `modèle de l'agent « ${name} » : ${outcome.reason}`;
        try {
            const tools = await this.usableTools.of(ready.definition, creatorTeams);
            if (typeof tools === 'string') return tools;
            return { digest: ready.digest, llm: outcome.access, tools: tools.map(({ name, title }) => ({ name, title })) };
        } catch (error) {
            return reasonOf(error);
        }
    }
}

/** What the definition declared ready asks for; its company tools keep their title, for the factory to name them once
 * the IT withdraws one. */
type ReadyAgent = { digest: string; llm: AgentDeployment['llm']; tools: PublishedTool[] };

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
