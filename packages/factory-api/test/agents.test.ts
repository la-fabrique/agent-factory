import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import { createAgentsHandler } from '../src/api/rest/index.ts';
import type { PublishedAgents, Workspaces } from '../src/modules/agents/index.ts';
import { AgentReadiness, DeclareAgentReady, ListAgents } from '../src/modules/agents/index.ts';

// Volume en mémoire : derniers brouillons et marqueurs « prêt » ; registre : agents publiés.
function factory(options: { workspaces?: Record<string, string>; started?: string[]; published?: string[] } = {}) {
    const workspaces = new Map(Object.entries(options.workspaces ?? {}));
    const marks = new Map<string, string>();
    const store: Workspaces = {
        names: async () => [...workspaces.keys(), ...(options.started ?? [])],
        draftOf: async name => workspaces.get(name),
        readyDigestOf: async name => marks.get(name),
        markReady: async (name, digest) => {
            marks.set(name, digest);
        }
    };
    const published: PublishedAgents = { listPublished: async () => (options.published ?? []).map(name => ({ name })) };
    const readiness = new AgentReadiness(store);
    return {
        workspaces,
        readiness,
        declare: new DeclareAgentReady(store),
        list: new ListAgents({ workspaces: store, readiness, published })
    };
}

describe('états des agents', () => {
    it('garde en brouillon un agent qui n’a pas été déclaré prêt', async () => {
        const { readiness } = factory({ workspaces: { 'support-rh': 'v1' } });
        assert.equal(await readiness.of('support-rh'), 'draft');
    });

    it('rend prêt le brouillon déclaré prêt', async () => {
        const { readiness, declare } = factory({ workspaces: { 'support-rh': 'v1' } });
        assert.deepEqual(await declare.execute('support-rh'), { status: 'ready', name: 'support-rh' });
        assert.equal(await readiness.of('support-rh'), 'ready');
    });

    it('remet en brouillon un agent prêt qui reçoit un nouveau brouillon', async () => {
        const { readiness, declare, workspaces } = factory({ workspaces: { 'support-rh': 'v1' } });
        await declare.execute('support-rh');
        workspaces.set('support-rh', 'v2');
        assert.equal(await readiness.of('support-rh'), 'draft');
    });

    it('refuse de déclarer prêt un agent sans brouillon, avec le motif', async () => {
        const result = await factory().declare.execute('agent-inconnu');
        assert.ok(result.status === 'refused' && result.reason.includes('aucun brouillon'));
    });

    it('refuse de déclarer prêt un nom invalide', async () => {
        const result = await factory().declare.execute('../etc');
        assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"));
    });

    it('liste chaque agent avec son état le plus avancé, publiés compris', async () => {
        const { list, declare } = factory({
            workspaces: { 'conges-paie': 'a', 'notes-de-frais': 'b', 'support-rh': 'c' },
            published: ['support-rh', 'builder-assistant']
        });
        await declare.execute('notes-de-frais');
        assert.deepEqual(await list.execute(), [
            { name: 'builder-assistant', state: 'published' },
            { name: 'conges-paie', state: 'draft' },
            { name: 'notes-de-frais', state: 'ready' },
            { name: 'support-rh', state: 'published' }
        ]);
    });

    it('shows an agent started without a definition as in progress', async () => {
        const { list } = factory({ started: ['support-rh'] });
        assert.deepEqual(await list.execute(), [{ name: 'support-rh', state: 'in-progress' }]);
    });
});

// The factory's agents page, read through its HTTP route.
async function readAgentsPage(chatUrl: string | undefined): Promise<unknown> {
    const { list, declare } = factory({ workspaces: { 'conges-paie': 'a' }, published: ['support-rh'] });
    const handler = createAgentsHandler({ listAgents: list, declareAgentReady: declare }, { chatUrl });
    const server = createServer((request, response) => void handler(request, response));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
        const { port } = server.address() as AddressInfo;
        return await (await fetch(`http://127.0.0.1:${port}/api/agents`)).json();
    } finally {
        server.close();
    }
}

describe('page des agents', () => {
    it('donne à un agent publié le lien qui l’ouvre dans le chat', async () => {
        assert.deepEqual(await readAgentsPage('http://localhost:5175'), {
            agents: [
                { name: 'conges-paie', state: 'draft' },
                { name: 'support-rh', state: 'published', chatLink: 'http://localhost:5175/?agent=support-rh' }
            ]
        });
    });

    it('ne donne aucun lien quand aucun chat n’est configuré', async () => {
        assert.deepEqual(await readAgentsPage(undefined), {
            agents: [
                { name: 'conges-paie', state: 'draft' },
                { name: 'support-rh', state: 'published' }
            ]
        });
    });
});
