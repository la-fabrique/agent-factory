import { randomUUID } from 'node:crypto';
import { type AgentRegistryAccess, callAgentRegistry } from '../../../shared/agent-registry-access.ts';
import { workspaceDir } from '../../workspaces/index.ts';
import type { AgentDeployment, AgentRegistry } from '../application/ports.ts';

export type RegistryAgentDeploymentsConfig = {
    registry: AgentRegistryAccess;
    image: string;
    /** Runtime of the registry where the published agents run. */
    runtime: string;
    /** Docker volume of the workspaces: each agent mounts its own workspace, read-only. */
    definitionsVolume: string;
    readyTimeoutMs: number;
};

const PUBLISHED_BY = 'la-fabrique.github.io/published-by';
// The registry offers the agent only to the members of these groups, comma-separated; without it, to everyone.
const GROUPS = 'la-fabrique.github.io/groups';
const FACTORY = 'factory';
const POLL_MS = 1000;
const UNREACHABLE = "registre d'agents injoignable";

// The produced-agent image serves AG-UI on this port and requires this token, which the chat reads in the vault.
const AG_UI = { protocol: 'AGUI', port: 8084, path: '/ag-ui' };
const TOKEN_ENV = 'AGUI_TOKEN';

type Deployment = {
    metadata?: { name?: string };
    spec?: { targetRef?: { kind?: string; name?: string } };
    status?: { conditions?: { type?: string; status?: string }[]; runtime?: { resourceId?: string } };
};

// The agent registry's API: the factory declares an Agent and its Deployment; the registry starts it on its runtime,
// gives it its token and its LLM key, and offers it to the chat once Ready.
export class RegistryAgentDeployments implements AgentRegistry {
    private readonly config: RegistryAgentDeploymentsConfig;

    constructor(config: RegistryAgentDeploymentsConfig) {
        this.config = config;
    }

    async ownerOf(name: string): Promise<'factory' | 'other' | undefined> {
        const agent = (await this.call('GET', `/v0/agents/${name}`, undefined, [404])) as { metadata?: { annotations?: Record<string, string> } } | undefined;
        if (agent === undefined) return undefined;
        return agent.metadata?.annotations?.[PUBLISHED_BY] === FACTORY ? 'factory' : 'other';
    }

    // A fresh revision on every publication: the Ready condition of the replaced container stays until the new one
    // answers, only the revision it gives back tells them apart.
    async deploy(deployment: AgentDeployment): Promise<void> {
        const revision = randomUUID();
        await this.apply(this.agentOf(deployment));
        await this.apply(this.deploymentOf(deployment, revision));
        try {
            await this.waitReady(deployment.name, revision);
        } catch (error) {
            await this.call('DELETE', `/v0/deployments/${deployment.name}`, undefined, [404]).catch(() => undefined);
            throw error;
        }
    }

    /** Every agent the registry runs is published, whoever published it. */
    async listPublished(): Promise<{ name: string }[]> {
        return (await this.deployments()).flatMap(item => {
            const target = item.spec?.targetRef;
            return target?.kind === 'Agent' && target.name !== undefined && isReady(item) ? [{ name: target.name }] : [];
        });
    }

    // Deleting the deployment stops the agent and has the registry revoke its token and LLM key. The deployment keeps
    // its name until the registry purges it, and the Agent's declaration goes only after: until then, publishing that
    // name again is refused.
    async withdraw(name: string): Promise<void> {
        await this.call('DELETE', `/v0/deployments/${name}`, undefined, [404]);
        await this.waitPurged(name);
        await this.call('DELETE', `/v0/agents/${name}/latest`, undefined, [404]);
    }

    private async waitPurged(name: string): Promise<void> {
        const deadline = Date.now() + this.config.readyTimeoutMs;
        while (Date.now() < deadline) {
            const remaining = await this.deployments({ includeTerminating: 'true' });
            if (!remaining.some(deployment => deployment.metadata?.name === name)) return;
            await new Promise(resolve => setTimeout(resolve, POLL_MS));
        }
        throw new Error(`l'agent ne s'arrête pas après ${this.config.readyTimeoutMs / 1000} s ; ses journaux sont sur l'hôte Docker`);
    }

    private async deployments(query: Record<string, string> = {}): Promise<Deployment[]> {
        const all: Deployment[] = [];
        let cursor: string | undefined;
        do {
            const params = new URLSearchParams(cursor === undefined ? query : { ...query, cursor });
            const page = ((await this.call('GET', `/v0/deployments?${params}`)) ?? {}) as { items?: Deployment[]; nextCursor?: string };
            all.push(...(page.items ?? []));
            cursor = page.nextCursor || undefined;
        } while (cursor !== undefined);
        return all;
    }

    // The registry refuses an agent that names an unknown MCP server, and blocks its deployment once the server is gone.
    private agentOf({ name, mcpServers, groups }: AgentDeployment): Record<string, unknown> {
        const annotations = { 'la-fabrique.github.io/auth': 'static', [PUBLISHED_BY]: FACTORY, ...(groups.length > 0 ? { [GROUPS]: groups.join(',') } : {}) };
        return {
            apiVersion: 'ar.dev/v1alpha1',
            kind: 'Agent',
            metadata: { name, annotations },
            spec: { source: { image: this.config.image, endpoints: [AG_UI] }, mcpServers: mcpServers.map(server => ({ kind: 'MCPServer', name: server })) }
        };
    }

    private deploymentOf({ name, digest, env, llmKey }: AgentDeployment, revision: string): Record<string, unknown> {
        return {
            apiVersion: 'ar.dev/v1alpha1',
            kind: 'Deployment',
            metadata: { name },
            spec: {
                targetRef: { kind: 'Agent', name },
                runtimeRef: { kind: 'Runtime', name: this.config.runtime },
                env: { ...env, AGENT_NAME: name, DEFINITION_DIGEST: digest },
                runtimeConfig: {
                    revision,
                    token: { env: TOKEN_ENV },
                    llmKey,
                    mounts: [{ volume: this.config.definitionsVolume, subpath: workspaceDir(name), target: '/definitions' }],
                    // The image's user; its root filesystem is read-only.
                    tmpfs: { '/data': 'uid=1000,gid=1000', '/work': 'uid=1000,gid=1000' }
                }
            }
        };
    }

    // One document per call: a multi-document body of JSON documents had only its first one applied.
    private async apply(resource: Record<string, unknown>): Promise<void> {
        const { results } = ((await this.call('POST', '/v0/apply', resource)) ?? {}) as { results?: { status?: string; error?: string }[] };
        const failed = results?.find(result => result.status === 'failed');
        if (failed !== undefined) throw new Error(`registre d'agents : ${failed.error ?? 'déclaration refusée'}`);
    }

    // A start that fails leaves no reason in the Deployment: the registry retries it until the deadline.
    private async waitReady(name: string, revision: string): Promise<void> {
        const deadline = Date.now() + this.config.readyTimeoutMs;
        while (Date.now() < deadline) {
            const deployment = (await this.call('GET', `/v0/deployments/${name}`, undefined, [404])) as Deployment | undefined;
            if (deployment !== undefined && isReady(deployment) && deployment.status?.runtime?.resourceId === revision) return;
            await new Promise(resolve => setTimeout(resolve, POLL_MS));
        }
        throw new Error(`l'agent ne répond pas après ${this.config.readyTimeoutMs / 1000} s ; ses journaux sont sur l'hôte Docker`);
    }

    // undefined for a tolerated status.
    private async call(method: string, path: string, body?: unknown, tolerated: number[] = []): Promise<unknown> {
        const response = await callAgentRegistry(this.config.registry, path, {
            method,
            body: body === undefined ? undefined : JSON.stringify(body),
            headers: body === undefined ? undefined : { 'content-type': 'application/yaml' }
        });
        if (response === undefined) throw new Error(UNREACHABLE);
        if (tolerated.includes(response.status)) return undefined;
        if (!response.ok) throw new Error(`registre d'agents : réponse ${response.status} à ${method} ${path}`);
        const text = await response.text();
        return text === '' ? undefined : (JSON.parse(text) as unknown);
    }
}

const isReady = (deployment: Deployment): boolean =>
    deployment.status?.conditions?.some(condition => condition.type === 'Ready' && condition.status === 'True') ?? false;
