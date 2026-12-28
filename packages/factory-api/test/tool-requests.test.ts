import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { RegistryToolRequests } from '../src/modules/tool-requests/adapters/registry-tool-requests.ts';
import { awaitedBy, FollowToolRequests, type RequestedTool, RequestTool, type ToolRegistry } from '../src/modules/tool-requests/index.ts';
import { access } from './agent-registry-access.ts';

const payroll = (state: RequestedTool['state'], neededBy = ['support-rh']): RequestedTool => ({
    name: 'donnees-paie',
    title: 'Données de paie',
    description: 'Lire le bulletin de paie',
    state,
    neededBy
});

// In-memory agent registry, and the agents whose ready mark was erased; a validated tool is prepared for the HR team.
function factory(tools: RequestedTool[] = []) {
    const stored = new Map(tools.map(tool => [tool.name, tool]));
    const erased: string[] = [];
    const registry: ToolRegistry = {
        listRequested: async () => [...stored.values()].filter(tool => tool.state !== 'validated'),
        find: async name => stored.get(name),
        save: async tool => {
            stored.set(tool.name, tool);
        }
    };
    const request = new RequestTool({
        registry,
        preparedTools: { isPreparedFor: async (name, teams) => stored.get(name)?.state === 'validated' && teams.includes('human-resources') },
        readyMarks: { erase: async agent => void erased.push(agent) },
        isValidAgentName: name => /^[a-z-]+$/.test(name)
    });
    return { stored, erased, request, follow: new FollowToolRequests(registry) };
}

const REQUEST = {
    name: 'donnees-paie',
    title: 'Données de paie',
    description: 'Lire le bulletin de paie',
    agent: 'support-rh',
    creatorTeams: ['human-resources']
};

describe('requesting a tool', () => {
    it('records the request and erases the ready mark of the agent that waits for it', async () => {
        const { stored, erased, request } = factory();
        assert.deepEqual(await request.execute(REQUEST), {
            status: 'requested',
            name: 'donnees-paie',
            agent: 'support-rh',
            neededBy: ['support-rh']
        });
        assert.deepEqual(stored.get('donnees-paie'), payroll('requested'));
        assert.deepEqual(erased, ['support-rh']);
    });

    it('adds a second agent to a tool already requested, keeping its state', async () => {
        const { stored, request } = factory([payroll('being-built')]);
        const result = await request.execute({ ...REQUEST, agent: 'conges-paie', description: 'autre texte' });
        assert.deepEqual(stored.get('donnees-paie'), payroll('being-built', ['support-rh', 'conges-paie']));
        assert.ok(result.status === 'requested' && result.neededBy.join() === 'support-rh,conges-paie');
    });

    it('records once an agent that asks twice, and no title when none is given', async () => {
        const { stored, request } = factory();
        const { title: _, ...untitled } = REQUEST;
        await request.execute(untitled);
        await request.execute(untitled);
        assert.deepEqual(stored.get('donnees-paie'), {
            name: 'donnees-paie',
            description: 'Lire le bulletin de paie',
            state: 'requested',
            neededBy: ['support-rh']
        });
    });

    it('refuses a tool the company already validated for the team of the creator', async () => {
        const result = await factory([payroll('validated', [])]).request.execute(REQUEST);
        assert.ok(result.status === 'refused' && result.reason.includes('déjà validé'));
    });

    it('refuses the name of a tool prepared for other teams only, without saying the tool exists', async () => {
        const { request, stored } = factory([payroll('validated', [])]);
        const result = await request.execute({ ...REQUEST, creatorTeams: ['sales'] });
        assert.ok(result.status === 'refused' && result.reason.includes('« donnees-paie » est déjà pris'), JSON.stringify(result));
        assert.doesNotMatch(result.reason, /validé|existe|Données de paie/);
        assert.equal(stored.get('donnees-paie')?.state, 'validated');
    });

    it('refuses an invalid tool name, an invalid agent name and an empty description', async () => {
        const { request, stored } = factory();
        for (const invalid of [{ name: 'Paie!' }, { name: '-paie' }, { name: 'paie!' }, { name: 'a'.repeat(64) }, { agent: '../etc' }, { description: '  ' }]) {
            assert.equal((await request.execute({ ...REQUEST, ...invalid })).status, 'refused');
        }
        assert.equal(stored.size, 0);
    });
});

describe('following the requested tools', () => {
    it('offers the next states of a requested tool and its description', async () => {
        assert.deepEqual(await factory([payroll('requested')]).follow.open('donnees-paie'), {
            tool: payroll('requested'),
            offers: { description: true, states: ['being-built', 'refused'] }
        });
    });

    it('lists each request with what can be done with it', async () => {
        assert.deepEqual(await factory([payroll('refused')]).follow.browse(), [
            { tool: payroll('refused'), offers: { description: true, states: ['requested'] } }
        ]);
    });

    it('lists the requests', async () => {
        assert.deepEqual(await factory([payroll('refused')]).follow.list(), [payroll('refused')]);
    });

    it('offers nothing on a validated tool', async () => {
        assert.deepEqual((await factory([payroll('validated', [])]).follow.open('donnees-paie'))?.offers, { description: false, states: [] });
    });

    it('moves a tool being built to refused, and a refused one back to requested', async () => {
        const { follow, stored } = factory([payroll('being-built')]);
        assert.equal((await follow.change('donnees-paie', { state: 'refused' }))?.status, 'changed');
        assert.equal((await follow.change('donnees-paie', { state: 'requested' }))?.status, 'changed');
        assert.equal(stored.get('donnees-paie')?.state, 'requested');
    });

    it('refuses a move the request cannot make, and keeps the tool as it was', async () => {
        const { follow, stored } = factory([payroll('refused')]);
        const result = await follow.change('donnees-paie', { state: 'being-built' });
        assert.ok(result?.status === 'refused' && result.reason.includes('ne peut pas passer'));
        assert.equal(stored.get('donnees-paie')?.state, 'refused');
    });

    it('makes the description more precise, but never empty', async () => {
        const { follow, stored } = factory([payroll('requested')]);
        await follow.change('donnees-paie', { description: ' Lire le bulletin et le net à payer ' });
        assert.equal(stored.get('donnees-paie')?.description, 'Lire le bulletin et le net à payer');
        assert.equal((await follow.change('donnees-paie', { description: '' }))?.status, 'refused');
    });

    it('refuses any change to a validated tool', async () => {
        assert.equal((await factory([payroll('validated', [])]).follow.change('donnees-paie', { description: 'x' }))?.status, 'refused');
    });

    it('finds no tool under an unknown name', async () => {
        assert.equal(await factory().follow.change('inconnu', { state: 'refused' }), undefined);
        assert.equal(await factory().follow.open('inconnu'), undefined);
    });

    it('says which tools an agent waits for, the refused ones blocking it, and forgets the validated ones', () => {
        const tools = [payroll('refused'), { ...payroll('validated'), name: 'planning' }, { ...payroll('requested'), name: 'badges' }];
        assert.deepEqual(awaitedBy('support-rh', tools), { waitsFor: ['donnees-paie', 'badges'], blockedBy: ['donnees-paie'] });
    });
});

describe('requested tools kept in the agent registry', () => {
    let registry: Server;
    let apiUrl: URL;
    const resources = new Map<string, unknown>();
    let failure: { status: number; body: unknown } | undefined;
    let applied: unknown;
    let contentType: string | undefined;
    let applyResult: unknown = { results: [{ status: 'created' }] };

    const resource = (name: string, metadata: Record<string, unknown>, spec: Record<string, unknown>) => ({
        apiVersion: 'ar.dev/v1alpha1',
        kind: 'CompanyTool',
        metadata: { name, ...metadata },
        spec
    });

    before(async () => {
        registry = createServer(async (request, response) => {
            const url = new URL(request.url ?? '/', 'http://registry');
            const json = (status: number, body: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
            if (failure !== undefined) return json(failure.status, failure.body);
            if (request.method === 'POST' && url.pathname === '/v0/apply') {
                const chunks: Buffer[] = [];
                for await (const chunk of request) chunks.push(chunk as Buffer);
                contentType = request.headers['content-type'];
                applied = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                resources.set((applied as { metadata: { name: string } }).metadata.name, applied);
                return json(200, applyResult);
            }
            const one = /^\/v0\/companytools\/([^/]+)\/latest$/.exec(url.pathname);
            if (one !== null) return resources.has(one[1] ?? '') ? json(200, resources.get(one[1] ?? '')) : json(404, {});
            const items = [...resources.values()];
            // Two pages, to read past the first one.
            if (url.searchParams.get('cursor') === 'p2') return json(200, { items: items.slice(1), nextCursor: '' });
            return json(200, { items: items.slice(0, 1), nextCursor: 'p2' });
        });
        await new Promise<void>(resolve => registry.listen(0, '127.0.0.1', resolve));
        apiUrl = new URL(`http://127.0.0.1:${(registry.address() as AddressInfo).port}`);
    });
    after(() => registry.close());

    it('writes a request back without a toolset, and reads it again with the agents that wait for it', async () => {
        resources.clear();
        const tools = new RegistryToolRequests(access(apiUrl));
        await tools.save(payroll('being-built', ['support-rh', 'conges-paie']));
        assert.deepEqual(await tools.find('donnees-paie'), payroll('being-built', ['support-rh', 'conges-paie']));
        const { apiVersion, kind } = applied as Record<string, unknown>;
        assert.deepEqual([apiVersion, kind, contentType], ['ar.dev/v1alpha1', 'CompanyTool', 'application/json']);
    });

    it('reads back a refused request without a title nor an agent', async () => {
        const { title: _, ...untitled } = payroll('refused', []);
        const tools = new RegistryToolRequests(access(apiUrl));
        await tools.save(untitled);
        assert.deepEqual(await tools.find('donnees-paie'), untitled);
    });

    it('never writes a validated tool, which only the company declares', async () => {
        await assert.rejects(new RegistryToolRequests(access(apiUrl)).save(payroll('validated')), /est validé/);
    });

    it('fails when the registry refuses, gives no list or cannot be reached, rather than showing no request', async () => {
        const tools = new RegistryToolRequests(access(apiUrl));
        try {
            failure = { status: 503, body: {} };
            await assert.rejects(tools.listRequested(), /HTTP 503/);
            failure = { status: 200, body: {} };
            await assert.rejects(tools.listRequested(), /réponse illisible/);
            failure = { status: 404, body: {} };
            await assert.rejects(tools.save(payroll('requested')), /HTTP 404/);
        } finally {
            failure = undefined;
        }
        await assert.rejects(new RegistryToolRequests(access(new URL('http://127.0.0.1:1'))).listRequested(), /injoignable/);
    });

    it('lists the requests on every page by name, leaving out prepared tools and unreadable ones', async () => {
        resources.clear();
        resources.set('rh-documents', resource('rh-documents', {}, { description: 'RH', toolset: { type: 'mcp' } }));
        resources.set('unlabelled', resource('unlabelled', {}, { description: 'no toolset, no state' }));
        resources.set('unknown-state', resource('unknown-state', { labels: { 'la-fabrique.github.io/tool-state': 'lost' } }, {}));
        resources.set('null', null);
        resources.set('nameless', { metadata: {}, spec: { toolset: {} } });
        resources.set('text-toolset', resource('text-toolset', {}, { toolset: 'mcp' }));
        resources.set('null-toolset', resource('null-toolset', {}, { toolset: null }));
        resources.set('planning', resource('planning', { labels: { 'la-fabrique.github.io/tool-state': 'refused' } }, { title: '' }));
        await new RegistryToolRequests(access(apiUrl)).save(payroll('requested'));
        assert.deepEqual(await new RegistryToolRequests(access(apiUrl)).listRequested(), [
            payroll('requested'),
            { name: 'planning', description: '', state: 'refused', neededBy: [] }
        ]);
        assert.equal(await new RegistryToolRequests(access(apiUrl)).find('text-toolset'), undefined);
        assert.equal(await new RegistryToolRequests(access(apiUrl)).find('null-toolset'), undefined);
    });

    it('reads the tool the IT prepared with its toolset as validated', async () => {
        resources.clear();
        resources.set('donnees-paie', resource('donnees-paie', {}, { description: 'Paie', toolset: { type: 'mcp' } }));
        assert.deepEqual(await new RegistryToolRequests(access(apiUrl)).find('donnees-paie'), {
            name: 'donnees-paie',
            description: 'Paie',
            state: 'validated',
            neededBy: []
        });
    });

    it('finds no tool the registry does not know', async () => {
        resources.clear();
        assert.equal(await new RegistryToolRequests(access(apiUrl)).find('inconnu'), undefined);
    });

    it('fails when the registry refuses the request in its results', async () => {
        applyResult = { results: [{ status: 'failed', error: 'invalid' }] };
        try {
            await assert.rejects(new RegistryToolRequests(access(apiUrl)).save(payroll('requested')), /refusé \(invalid\)/);
        } finally {
            applyResult = { results: [{ status: 'created' }] };
        }
    });
});
