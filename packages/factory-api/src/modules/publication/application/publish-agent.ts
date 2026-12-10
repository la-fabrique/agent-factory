import type { Json } from '../../../shared/json.ts';
import type { ValidatedMcpCatalog } from '../../catalog/index.ts';
import { extractMcpToolsets } from '../../definitions/index.ts';
import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import { llmAccessOf, llmVariables } from '../domain/llm-access.ts';
import type { AgentDefinitions, AgentDeployment, AgentReadiness, AgentRegistry } from './ports.ts';

export type PublicationResult = { status: 'published'; name: string } | { status: 'refused'; reason: string };

type Dependencies = {
    readiness: AgentReadiness;
    definitions: AgentDefinitions;
    registry: AgentRegistry;
    catalog: ValidatedMcpCatalog;
    /** Address of the platform's LLM, given to every published agent. */
    llmBaseUrl: string;
    /** The company's groups an agent may be published for. */
    knownGroups: string[];
};

// Everything is checked before the registry deploys anything; the registry gives the agent its secrets.
export class PublishAgent {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** The groups the agent may be published for, in the order the company lists them. */
    knownGroups(): string[] {
        return [...this.deps.knownGroups];
    }

    /** Without groups, the agent is offered to everyone; republishing replaces its groups. */
    async execute(name: string, groups: string[] = []): Promise<PublicationResult> {
        const refusal = this.groupsRefusal(groups) ?? (await this.readinessRefusal(name)) ?? (await this.registryRefusal(name));
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const deployment = await this.deploymentOf(name);
        if (typeof deployment === 'string') return { status: 'refused', reason: deployment };
        try {
            await this.deps.registry.deploy({ ...deployment, groups: [...new Set(groups)] });
            return { status: 'published', name };
        } catch (error) {
            return { status: 'refused', reason: `l'agent n'a pas démarré : ${reasonOf(error)}` };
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
            if ((await this.deps.registry.ownerOf(name)) === 'other') {
                return `le nom « ${name} » est déjà pris par un agent de la plateforme que la factory n'a pas publié : choisissez un autre nom`;
            }
            return undefined;
        } catch (error) {
            return reasonOf(error);
        }
    }

    private async deploymentOf(name: string): Promise<Omit<AgentDeployment, 'groups'> | string> {
        const ready = await this.deps.definitions.of(name);
        if (ready === undefined) return `définition de l'agent « ${name} » illisible`;
        const outcome = llmAccessOf(ready.definition);
        if (!outcome.ok) return `modèle de l'agent « ${name} » : ${outcome.reason}`;
        const mcpServers = await this.mcpServersOf(ready.definition);
        if (typeof mcpServers === 'string') return mcpServers;
        const { env, keyEnv } = llmVariables(outcome.access, this.deps.llmBaseUrl);
        return { name, digest: ready.digest, env, llmKey: { env: keyEnv, models: outcome.access.models }, mcpServers };
    }

    // The definition names its servers by URL, the registry by resource name. A server withdrawn since the agent was
    // declared ready refuses the publication: the registry would refuse the agent anyway.
    private async mcpServersOf(definition: Json): Promise<string[] | string> {
        const urls = extractMcpToolsets(definition).flatMap(({ source }) => (source.kind === 'remote' ? [source.url] : []));
        if (urls.length === 0) return [];
        let validated: Map<string, string>;
        try {
            validated = new Map((await this.deps.catalog.list()).map(server => [server.url, server.name]));
        } catch (error) {
            return reasonOf(error);
        }
        const withdrawn = urls.filter(url => !validated.has(url));
        if (withdrawn.length > 0) return `serveur MCP qui n'est plus validé : ${[...new Set(withdrawn)].join(', ')}`;
        return [...new Set(urls.map(url => validated.get(url) ?? url))];
    }
}

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
