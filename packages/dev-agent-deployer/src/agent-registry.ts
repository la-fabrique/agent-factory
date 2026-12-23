// Declares the agents in the company's agent registry as a deployer does: the chat and the factory read them there.
import { setTimeout as sleep } from 'node:timers/promises';

const PUBLISHED_BY = 'la-fabrique.github.io/published-by';
const FACTORY = 'factory';
const API_VERSION = 'ar.dev/v1alpha1';
const POLL_MS = 100;
const TIMEOUT_MS = 15_000;

export type Listing = { name: string; port: number; path: string; groups: string[] };

export type AgentRegistryConfig = { url: string; runtime: string; issuer: string; clientId: string; clientSecret: string };

type Resource = {
    metadata?: { name?: string; annotations?: Record<string, string> };
    status?: { conditions?: { type?: string; status?: string }[] };
};

const isReady = (deployment: Resource): boolean =>
    deployment.status?.conditions?.some(condition => condition.type === 'Ready' && condition.status === 'True') ?? false;

export const hostOf = (agent: string): string => `agent-${agent}`;

export class AgentRegistry {
    private readonly config: AgentRegistryConfig;

    constructor(config: AgentRegistryConfig) {
        this.config = config;
    }

    async isTakenByAnother(name: string): Promise<boolean> {
        const agent = (await this.call('GET', `/v0/agents/${name}`)) as Resource | undefined;
        return agent !== undefined && agent.metadata?.annotations?.[PUBLISHED_BY] !== FACTORY;
    }

    /** Done once the registry offers the agent: before, the chat would not list it yet. */
    async declare({ name, port, path, groups }: Listing): Promise<void> {
        const annotations = {
            'la-fabrique.github.io/auth': 'static',
            [PUBLISHED_BY]: FACTORY,
            ...(groups.length > 0 ? { 'la-fabrique.github.io/groups': groups.join(',') } : {})
        };
        await this.apply({ kind: 'Agent', metadata: { name, annotations }, spec: { source: { endpoints: [{ protocol: 'AGUI', port, path }] } } });
        await this.apply({
            kind: 'Deployment',
            metadata: { name },
            spec: {
                targetRef: { kind: 'Agent', name },
                runtimeRef: { kind: 'Runtime', name: this.config.runtime },
                runtimeConfig: { host: hostOf(name) }
            }
        });
        await this.until(async () => isReady(((await this.call('GET', `/v0/deployments/${name}`)) ?? {}) as Resource), `does not offer ${name}`);
    }

    /** Done once the registry has purged the deployment: until then, it refuses that name again. */
    async withdraw(name: string): Promise<void> {
        await this.call('DELETE', `/v0/deployments/${name}`);
        await this.until(async () => !(await this.deploymentNames()).includes(name), `keeps the deployment of ${name}`);
        await this.call('DELETE', `/v0/agents/${name}/latest`);
    }

    private async deploymentNames(): Promise<(string | undefined)[]> {
        const names: (string | undefined)[] = [];
        let cursor = '';
        do {
            const query = new URLSearchParams({ includeTerminating: 'true', ...(cursor === '' ? {} : { cursor }) });
            const page = (await this.call('GET', `/v0/deployments?${query}`)) as { items?: Resource[]; nextCursor?: string };
            names.push(...(page.items ?? []).map(item => item.metadata?.name));
            cursor = page.nextCursor ?? '';
        } while (cursor !== '');
        return names;
    }

    private async until(done: () => Promise<boolean>, failure: string): Promise<void> {
        const deadline = Date.now() + TIMEOUT_MS;
        while (!(await done())) {
            if (Date.now() > deadline) throw new Error(`the agent registry ${failure}`);
            await sleep(POLL_MS);
        }
    }

    // The registry answers 200 even when it refuses a document: the refusal is in its results.
    private async apply(document: { kind: string; metadata: object; spec: object }): Promise<void> {
        const answer = (await this.call('POST', '/v0/apply', { apiVersion: API_VERSION, ...document })) as { results?: { status?: string; error?: string }[] };
        const refused = answer.results?.find(result => result.status === 'failed');
        if (refused !== undefined) throw new Error(`the agent registry refused the ${document.kind}: ${refused.error}`);
    }

    /** undefined for what the registry does not hold, and for an answer without a body. */
    private async call(method: string, path: string, body?: unknown): Promise<unknown> {
        const response = await fetch(new URL(path, this.config.url), {
            method,
            headers: { authorization: `Bearer ${await this.token()}`, 'content-type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        const text = await response.text();
        if (response.status === 404) return undefined;
        if (!response.ok) throw new Error(`agent registry: HTTP ${response.status} at ${method} ${path}: ${text}`);
        return text === '' ? undefined : JSON.parse(text);
    }

    private async token(): Promise<string> {
        const { issuer, clientId, clientSecret } = this.config;
        const response = await fetch(`${issuer}/protocol/openid-connect/token`, {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scope: 'agent-registry' })
        });
        const { access_token } = (await response.json()) as { access_token?: string };
        if (access_token === undefined) throw new Error(`Keycloak: no token for ${clientId} (HTTP ${response.status})`);
        return access_token;
    }
}
