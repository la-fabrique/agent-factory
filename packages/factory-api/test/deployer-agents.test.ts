import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import { DeployerAgents } from '../src/modules/publication/adapters/deployer-agents.ts';

type Request = { revision: string; package: { reference: string; digest: string }; groups: string[]; [key: string]: unknown };

// Deployer en mémoire : un agent démarre en `startPolls` lectures ; jusque-là, la révision servie reste la précédente.
const deployer = {
    requests: new Map<string, Request>(),
    served: new Map<string, string>(),
    polls: 0,
    startPolls: 1,
    starts: true,
    removed: [] as string[],
    authorizations: [] as string[],
    contentTypes: [] as (string | undefined)[],
    refusal: undefined as [number, unknown?] | undefined,
    reason: "the agent's container stopped while starting" as string | undefined
};

function readBody(request: IncomingMessage): Promise<string> {
    return new Promise(resolve => {
        let body = '';
        request.on('data', chunk => (body += chunk)).on('end', () => resolve(body));
    });
}

async function serve(request: IncomingMessage): Promise<[number, unknown?]> {
    deployer.authorizations.push(request.headers.authorization ?? '');
    const name = decodeURIComponent(new URL(request.url ?? '/', 'http://deployer').pathname.split('/')[2] ?? '');
    if (request.method === 'PUT') {
        deployer.contentTypes.push(request.headers['content-type']);
        deployer.requests.set(name, JSON.parse(await readBody(request)) as Request);
        deployer.polls = 0;
        return [202, { name, state: 'starting' }];
    }
    if (request.method === 'GET') {
        const wanted = deployer.requests.get(name);
        if (wanted === undefined) return [404, { title: 'Not Found' }];
        deployer.polls += 1;
        if (!deployer.starts) return [200, { name, state: 'failed', reason: deployer.reason }];
        if (deployer.polls > deployer.startPolls) deployer.served.set(name, wanted.revision);
        const served = deployer.served.get(name);
        return [200, { name, state: served === undefined ? 'starting' : 'ready', servedRevision: served }];
    }
    if (request.method === 'DELETE') {
        if (deployer.refusal !== undefined) return deployer.refusal;
        deployer.removed.push(name);
        deployer.requests.delete(name);
        return [204];
    }
    return [405];
}

const SUPPORT_RH = {
    name: 'support-rh',
    version: 'd1',
    llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] },
    tools: ['rh-documents'],
    groups: [] as string[]
};

describe('faire tourner un agent par le deployer d’agents', () => {
    let server: Server;
    let agents: DeployerAgents;
    let url: URL;

    before(async () => {
        server = createServer(async (request, response) => {
            const [status, body] = await serve(request);
            response.writeHead(status, { 'content-type': 'application/json' });
            response.end(body === undefined ? '' : JSON.stringify(body));
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        url = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
        agents = new DeployerAgents({ deployer: { url, token: async () => 'factory-token' }, readyTimeoutMs: 3500 });
    });
    after(() => server.close());
    beforeEach(() => {
        deployer.requests.clear();
        deployer.served.clear();
        deployer.removed = [];
        deployer.authorizations = [];
        deployer.contentTypes = [];
        deployer.refusal = undefined;
        deployer.reason = "the agent's container stopped while starting";
        deployer.startPolls = 1;
        deployer.starts = true;
    });

    it('demande l’agent par son nom et ses références, sans aucun secret ni chemin', async () => {
        await agents.deploy(SUPPORT_RH);
        const request = deployer.requests.get('support-rh');
        assert.deepEqual(request?.package, { reference: 'support-rh', digest: 'sha256:d1' });
        assert.deepEqual(Object.keys(request ?? {}).sort(), ['auth', 'groups', 'llm', 'needs', 'package', 'revision', 'tools']);
        assert.deepEqual(request?.needs, { programs: ['bash', 'curl', 'gh', 'git', 'jq', 'node', 'npm', 'python3'] });
        assert.deepEqual(request?.tools, ['rh-documents']);
        assert.deepEqual(request?.auth, { mode: 'static' });
        assert.deepEqual(deployer.contentTypes, ['application/json']);
        assert.doesNotMatch(JSON.stringify(request), /KEY|TOKEN|\/definitions|volume/i);
        assert.ok(deployer.authorizations.every(header => header === 'Bearer factory-token'));
    });

    it('garde la même révision pour une même demande, quels que soient les groupes', async () => {
        await agents.deploy(SUPPORT_RH);
        const first = deployer.requests.get('support-rh')?.revision;
        await agents.deploy({ ...SUPPORT_RH, groups: ['human-resources'] });
        assert.equal(deployer.requests.get('support-rh')?.revision, first);
        await agents.deploy({ ...SUPPORT_RH, version: 'd2' });
        assert.notEqual(deployer.requests.get('support-rh')?.revision, first);
    });

    it('attend que la nouvelle révision réponde, malgré l’agent précédent qui tourne encore', async () => {
        await agents.deploy(SUPPORT_RH);
        await agents.deploy({ ...SUPPORT_RH, version: 'd2' });
        assert.equal(deployer.served.get('support-rh'), deployer.requests.get('support-rh')?.revision);
    });

    it('rend la raison d’un agent qui ne démarre pas', async () => {
        deployer.starts = false;
        await assert.rejects(agents.deploy(SUPPORT_RH), /stopped while starting/);
        deployer.reason = undefined;
        await assert.rejects(agents.deploy(SUPPORT_RH), /l'agent ne démarre pas/);
    });

    it('rend un échec quand le deployer ne connaît plus l’agent demandé', async () => {
        deployer.startPolls = 100;
        const deploying = agents.deploy(SUPPORT_RH);
        await new Promise(resolve => setTimeout(resolve, 100));
        deployer.requests.delete('support-rh');
        await assert.rejects(deploying, /arrêté au démarrage/);
    });

    it('retire l’agent qui ne répond pas avant le délai', async () => {
        deployer.startPolls = 100;
        await assert.rejects(agents.deploy(SUPPORT_RH), { message: "l'agent ne répond pas après 3.5 s" });
        assert.deepEqual(deployer.removed, ['support-rh']);
    });

    it('says that the agent that does not answer in time could not be withdrawn either', async () => {
        deployer.startPolls = 100;
        deployer.refusal = [503, { title: 'Runtime unavailable' }];
        const hurried = new DeployerAgents({ deployer: { url, token: async () => 'factory-token' }, readyTimeoutMs: 50 });
        await assert.rejects(hurried.deploy(SUPPORT_RH), /après 0.05 s, et il n'a pas pu être retiré \(deployer d'agents : Runtime unavailable\)/);
    });

    it('withdraws an agent, and fails with the title of a refusal or its status', async () => {
        await agents.withdraw('support-rh');
        assert.deepEqual(deployer.removed, ['support-rh']);
        deployer.refusal = [409, { title: 'Conflict' }];
        await assert.rejects(agents.withdraw('support-rh'), /deployer d'agents : Conflict/);
        deployer.refusal = [500];
        await assert.rejects(agents.withdraw('support-rh'), /réponse 500 à DELETE/);
    });

    it('dit que le deployer est injoignable', async () => {
        const down = new DeployerAgents({ deployer: { url: new URL('http://127.0.0.1:1'), token: async () => 't' }, readyTimeoutMs: 100 });
        await assert.rejects(down.deploy(SUPPORT_RH), /deployer d'agents injoignable/);
        await assert.rejects(down.withdraw('support-rh'), /deployer d'agents injoignable/);
    });
});
