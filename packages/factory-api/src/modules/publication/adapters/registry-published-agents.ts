import { type AgentRegistryAccess, callAgentRegistry } from '../../../shared/agent-registry-access.ts';
import type { AgentOwners } from '../application/ports.ts';

// Written by the agent deployer on each agent it runs for the factory.
const PUBLISHED_BY = 'la-fabrique.github.io/published-by';
const FACTORY = 'factory';
const UNREACHABLE = "registre d'agents injoignable";

type Deployment = {
    spec?: { targetRef?: { kind?: string; name?: string } };
    status?: { conditions?: { type?: string; status?: string }[] };
};

// The agent registry's catalog is the list of the published agents: the factory only reads it.
export class RegistryPublishedAgents implements AgentOwners {
    private readonly registry: AgentRegistryAccess;

    constructor(registry: AgentRegistryAccess) {
        this.registry = registry;
    }

    async ownerOf(name: string): Promise<'factory' | 'other' | undefined> {
        const agent = (await this.call(`/v0/agents/${name}`, [404])) as { metadata?: { annotations?: Record<string, string> } } | undefined;
        if (agent === undefined) return undefined;
        return agent.metadata?.annotations?.[PUBLISHED_BY] === FACTORY ? 'factory' : 'other';
    }

    /** Every agent the registry offers is published, whoever published it. */
    async listPublished(): Promise<{ name: string }[]> {
        const all: Deployment[] = [];
        let cursor: string | undefined;
        do {
            const params = new URLSearchParams(cursor === undefined ? {} : { cursor });
            const page = ((await this.call(`/v0/deployments?${params}`)) ?? {}) as { items?: Deployment[]; nextCursor?: string };
            all.push(...(page.items ?? []));
            cursor = page.nextCursor || undefined;
        } while (cursor !== undefined);
        return all.flatMap(item => {
            const target = item.spec?.targetRef;
            return target?.kind === 'Agent' && target.name !== undefined && isReady(item) ? [{ name: target.name }] : [];
        });
    }

    // undefined for a tolerated status.
    private async call(path: string, tolerated: number[] = []): Promise<unknown> {
        const response = await callAgentRegistry(this.registry, path);
        if (response === undefined) throw new Error(UNREACHABLE);
        if (tolerated.includes(response.status)) return undefined;
        if (!response.ok) throw new Error(`registre d'agents : réponse ${response.status} à GET ${path}`);
        const text = await response.text();
        return text === '' ? undefined : (JSON.parse(text) as unknown);
    }
}

const isReady = (deployment: Deployment): boolean =>
    deployment.status?.conditions?.some(condition => condition.type === 'Ready' && condition.status === 'True') ?? false;
