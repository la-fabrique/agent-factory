import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import { RegistryAgentDeployments } from '../src/modules/publication/adapters/registry-agent-deployments.ts';
import { access } from './agent-registry-access.ts';

type Resource = { kind: string; metadata: { name: string; annotations?: Record<string, string> }; spec: Record<string, unknown> };

// Registre d'agents en mémoire. Comme le vrai, il garde le statut Ready du conteneur remplacé tant que le nouveau ne
// répond pas : le déploiement en cours ne devient prêt qu'après `startPolls` lectures.
const registry = {
    agents: new Map<string, Resource>(),
    deployments: new Map<string, { resource: Resource; resourceId?: string; ready: boolean; polls: number }>(),
    deleted: [] as string[],
    startPolls: 1,
    starts: true
};

function readBody(request: IncomingMessage): Promise<string> {
    return new Promise(resolve => {
        let body = '';
        request.on('data', chunk => (body += chunk)).on('end', () => resolve(body));
    });
}

async function serve(request: IncomingMessage): Promise<[number, unknown?]> {
    const [, , collection, name] = new URL(request.url ?? '/', 'http://registry').pathname.split('/');
    if (request.method === 'POST' && collection === 'apply') {
        const resource = JSON.parse(await readBody(request)) as Resource;
        if (resource.kind === 'Agent') registry.agents.set(resource.metadata.name, resource);
        else {
            const previous = registry.deployments.get(resource.metadata.name);
            registry.deployments.set(resource.metadata.name, { ...(previous ?? { ready: false }), resource, polls: 0 });
        }
        return [200, { results: [{ status: 'created' }] }];
    }
    if (request.method === 'GET' && collection === 'agents') {
        const agent = registry.agents.get(name ?? '');
        return agent === undefined ? [404] : [200, agent];
    }
    if (request.method === 'GET' && collection === 'deployments' && name === undefined) {
        return [200, { items: [...registry.deployments.values()].map(statusOf) }];
    }
    if (request.method === 'GET' && collection === 'deployments') {
        const deployment = registry.deployments.get(name ?? '');
        if (deployment === undefined) return [404];
        deployment.polls += 1;
        if (registry.starts && deployment.polls > registry.startPolls) {
            deployment.ready = true;
            deployment.resourceId = (deployment.resource.spec.runtimeConfig as { revision: string }).revision;
        }
        return [200, statusOf(deployment)];
    }
    if (request.method === 'DELETE' && collection === 'deployments') {
        registry.deleted.push(name ?? '');
        registry.deployments.delete(name ?? '');
        return [204];
    }
    return [404];
}

const statusOf = ({ resource, ready, resourceId }: { resource: Resource; ready: boolean; resourceId?: string }) => ({
    ...resource,
    status: { conditions: [{ type: 'Ready', status: ready ? 'True' : 'False' }], runtime: { resourceId } }
});

type DeploymentSpec = { env?: Record<string, string>; runtimeConfig?: { revision?: string; [key: string]: unknown } };
const specOf = (name: string): DeploymentSpec => (registry.deployments.get(name)?.resource.spec ?? {}) as DeploymentSpec;

const SUPPORT_RH = {
    name: 'support-rh',
    digest: 'sha256:d1',
    env: { ANTHROPIC_BASE_URL: 'http://llm' },
    llmKey: { env: ['ANTHROPIC_API_KEY'], models: ['m'] },
    mcpServers: ['rh-documents'],
    groups: [] as string[]
};

describe('déployer un agent par le registre d’agents', () => {
    let server: Server;
    let deployments: RegistryAgentDeployments;

    before(async () => {
        server = createServer(async (request, response) => {
            const [status, body] = await serve(request);
            response.writeHead(status, { 'content-type': 'application/json' });
            response.end(body === undefined ? '' : JSON.stringify(body));
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        const apiUrl = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
        deployments = new RegistryAgentDeployments({
            registry: access(apiUrl),
            image: 'produced-agent:1',
            runtime: 'docker',
            definitionsVolume: 'defs',
            readyTimeoutMs: 2500
        });
    });
    after(() => server.close());
    beforeEach(() => {
        registry.agents.clear();
        registry.deployments.clear();
        registry.deleted = [];
        registry.startPolls = 1;
        registry.starts = true;
    });

    it('déclare l’agent comme publié par la factory, avec son jeton, sa clé LLM et son seul dossier de définitions', async () => {
        await deployments.deploy(SUPPORT_RH);
        assert.equal(await deployments.ownerOf('support-rh'), 'factory');
        const spec = specOf('support-rh');
        assert.deepEqual(spec.env, { ANTHROPIC_BASE_URL: 'http://llm', AGENT_NAME: 'support-rh', DEFINITION_DIGEST: 'sha256:d1' });
        const config = spec.runtimeConfig ?? {};
        assert.deepEqual(config.llmKey, SUPPORT_RH.llmKey);
        assert.deepEqual(config.token, { env: 'AGUI_TOKEN' });
        assert.deepEqual(config.mounts, [{ volume: 'defs', subpath: 'support-rh', target: '/definitions' }]);
    });

    it('nomme dans l’agent déclaré les serveurs MCP qu’il utilise', async () => {
        await deployments.deploy(SUPPORT_RH);
        assert.deepEqual(registry.agents.get('support-rh')?.spec.mcpServers, [{ kind: 'MCPServer', name: 'rh-documents' }]);
    });

    it('déclare l’agent pour tout le monde sans groupe, et pour ses seuls groupes sinon', async () => {
        await deployments.deploy(SUPPORT_RH);
        assert.equal(registry.agents.get('support-rh')?.metadata.annotations?.['la-fabrique.github.io/groups'], undefined);
        await deployments.deploy({ ...SUPPORT_RH, groups: ['human-resources', 'it'] });
        assert.equal(registry.agents.get('support-rh')?.metadata.annotations?.['la-fabrique.github.io/groups'], 'human-resources,it');
    });

    it('attend le nouveau conteneur à la republication, malgré l’état prêt du précédent', async () => {
        await deployments.deploy(SUPPORT_RH);
        registry.startPolls = 1;
        await deployments.deploy({ ...SUPPORT_RH, digest: 'sha256:d2' });
        const deployment = registry.deployments.get('support-rh');
        assert.equal(deployment?.polls, 2);
        assert.equal(deployment?.resourceId, specOf('support-rh').runtimeConfig?.revision);
    });

    it('retire l’agent qui ne répond pas avant le délai', async () => {
        registry.starts = false;
        await assert.rejects(deployments.deploy(SUPPORT_RH), /ne répond pas/);
        assert.deepEqual(registry.deleted, ['support-rh']);
    });

    it('distingue un agent qu’une autre équipe a déclaré', async () => {
        registry.agents.set('builder-assistant', { kind: 'Agent', metadata: { name: 'builder-assistant' }, spec: {} });
        assert.equal(await deployments.ownerOf('builder-assistant'), 'other');
        assert.equal(await deployments.ownerOf('absent'), undefined);
    });

    it('liste comme publiés les seuls agents prêts', async () => {
        await deployments.deploy(SUPPORT_RH);
        registry.starts = false;
        await deployments.deploy({ ...SUPPORT_RH, name: 'conges' }).catch(() => undefined);
        assert.deepEqual(await deployments.listPublished(), [{ name: 'support-rh' }]);
    });
});
