import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAgentsHandler } from '../src/api/rest/index.ts';
import { newVersionOf } from '../src/modules/agents/domain/agent-state.ts';
import type { Evaluations, PublishedAgents, RequestedTools, Workspaces } from '../src/modules/agents/index.ts';
import { AgentReadiness, DeclareAgentReady, DeleteAgent, ListAgents, ListToDo } from '../src/modules/agents/index.ts';
import type { RequestedTool } from '../src/modules/tool-requests/index.ts';
import { InMemoryLocks } from '../src/modules/workspaces/adapters/in-memory-locks.ts';
import { digestOf } from '../src/shared/digest.ts';
import { callRoute } from './call-route.ts';

// Stockage en mémoire : derniers brouillons et marqueurs « prêt » ; registre : agents publiés.
function factory(
    options: {
        workspaces?: Record<string, string>;
        started?: string[];
        published?: string[];
        tools?: RequestedTool[];
        failing?: Record<string, string[]>;
        deactivated?: Record<string, string>;
        publishedDigests?: Record<string, string>;
        publishedByOthers?: string[];
        uidOf?: Workspaces['uidOf'];
    } = {}
) {
    const workspaces = new Map(Object.entries(options.workspaces ?? {}));
    const marks = new Map<string, string>();
    const store: Workspaces = {
        names: async () => [...workspaces.keys(), ...(options.started ?? [])],
        uidOf: options.uidOf ?? (async name => `uid-of-${name}`),
        draftOf: async name => workspaces.get(name),
        readyDigestOf: async name => marks.get(name),
        markReady: async (name, digest) => {
            marks.set(name, digest);
        }
    };
    const published: PublishedAgents = { listPublished: async () => (options.published ?? []).map(name => ({ name })) };
    const requestedTools: RequestedTools = { list: async () => options.tools ?? [] };
    const failing = options.failing ?? {};
    const evaluations: Evaluations = {
        markOf: async name => (name in failing ? { passed: 1, total: 1 + (failing[name]?.length ?? 0), outOfDate: false } : undefined),
        failingQuestionsOf: async name => failing[name] ?? []
    };
    const readiness = new AgentReadiness(store);
    return {
        workspaces,
        readiness,
        declare: new DeclareAgentReady({ workspaces: store, requestedTools, evaluations }),
        list: new ListAgents({
            workspaces: store,
            readiness,
            published,
            requestedTools,
            evaluations,
            deactivations: { reasonOf: async name => options.deactivated?.[name] },
            publishedVersions: {
                isOurs: async name => !(options.publishedByOthers ?? []).includes(name),
                digestOf: async name => options.publishedDigests?.[name]
            }
        })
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
            published: ['support-rh', 'factory-builder-agent']
        });
        await declare.execute('notes-de-frais');
        assert.deepEqual(await list.execute(), [
            { name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] },
            { name: 'factory-builder-agent', state: 'published', hasWorkspace: false, waitsFor: [], blockedBy: [] },
            { name: 'notes-de-frais', uid: 'uid-of-notes-de-frais', state: 'ready', hasWorkspace: true, waitsFor: [], blockedBy: [] },
            { name: 'support-rh', uid: 'uid-of-support-rh', state: 'published', hasWorkspace: true, waitsFor: [], blockedBy: [], newVersion: 'draft' }
        ]);
    });

    it('shows a draft the factory withdrew from the chat with the reason', async () => {
        const { list } = factory({ workspaces: { conges: 'a' }, deactivated: { conges: 'the IT withdrew the tool « Leave balances »' } });
        assert.deepEqual(await list.execute(), [
            {
                name: 'conges',
                uid: 'uid-of-conges',
                state: 'draft',
                hasWorkspace: true,
                waitsFor: [],
                blockedBy: [],
                deactivation: 'the IT withdrew the tool « Leave balances »'
            }
        ]);
    });

    it('shows an agent started without a definition as in progress', async () => {
        const { list } = factory({ started: ['support-rh'] });
        assert.deepEqual(await list.execute(), [
            { name: 'support-rh', uid: 'uid-of-support-rh', state: 'in-progress', hasWorkspace: true, waitsFor: [], blockedBy: [] }
        ]);
    });

    it('still lists an agent whose missing uid cannot be written, without a uid', async () => {
        const { list } = factory({
            started: ['support-rh'],
            uidOf: async () => {
                throw new Error('ENOSPC');
            }
        });
        assert.deepEqual(await list.execute(), [{ name: 'support-rh', state: 'in-progress', hasWorkspace: true, waitsFor: [], blockedBy: [] }]);
    });
});

// The factory's agents page, read through its HTTP route.
async function readAgentsPage(chatUrl: string | undefined, path = '/api/agents', evaluatorAttached = true): Promise<{ status: number; body: unknown }> {
    const { list, declare } = factory({ workspaces: { 'conges-paie': 'a' }, published: ['support-rh'] });
    const deleteAgent = new DeleteAgent({
        platform: { ownerOf: async () => undefined, withdraw: async () => undefined },
        requestedTools: { forget: async () => undefined },
        workspaces: { delete: async () => undefined },
        lock: new InMemoryLocks()
    });
    const handler = createAgentsHandler(
        { listAgents: list, listToDo: new ListToDo(list, evaluatorAttached), declareAgentReady: declare, deleteAgent },
        { chatUrl }
    );
    return callRoute([handler], path);
}

const tool = (name: string, state: RequestedTool['state'], neededBy: string[]): RequestedTool => ({ name, description: 'x', state, neededBy });

describe('agents waiting for a requested tool', () => {
    it('shows the tools the agent waits for, and blocks it on a refused one', async () => {
        const { list } = factory({
            workspaces: { 'support-rh': 'v1', 'conges-paie': 'v1' },
            tools: [tool('donnees-paie', 'requested', ['support-rh']), tool('planning-sap', 'refused', ['support-rh'])]
        });
        assert.deepEqual(await list.execute(), [
            { name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] },
            {
                name: 'support-rh',
                uid: 'uid-of-support-rh',
                state: 'draft',
                hasWorkspace: true,
                waitsFor: ['donnees-paie', 'planning-sap'],
                blockedBy: ['planning-sap']
            }
        ]);
    });

    it('refuses to declare ready an agent waiting for a tool, naming the tool', async () => {
        const { declare, readiness } = factory({ workspaces: { 'support-rh': 'v1' }, tools: [tool('donnees-paie', 'being-built', ['support-rh'])] });
        const result = await declare.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes("attend l'outil « donnees-paie »"), JSON.stringify(result));
        assert.equal(await readiness.of('support-rh'), 'draft');
    });

    it('names every tool the agent waits for, and every example that fails', async () => {
        const tools = [tool('donnees-paie', 'requested', ['support-rh']), tool('planning', 'requested', ['support-rh'])];
        const waiting = await factory({ workspaces: { 'support-rh': 'v1' }, tools }).declare.execute('support-rh');
        assert.ok(waiting.status === 'refused' && waiting.reason.endsWith('attend les outils « donnees-paie », « planning »'), JSON.stringify(waiting));
        const failing = await factory({ workspaces: { 'support-rh': 'v1' }, failing: { 'support-rh': ['Leave?', 'RTT?'] } }).declare.execute('support-rh');
        assert.ok(failing.status === 'refused' && /^les exemples « Leave\? », « RTT\? » .* échouent /.test(failing.reason), JSON.stringify(failing));
    });

    it('declares ready an agent whose tool another agent waits for', async () => {
        const { declare } = factory({ workspaces: { 'support-rh': 'v1' }, tools: [tool('donnees-paie', 'requested', ['conges-paie'])] });
        assert.deepEqual(await declare.execute('support-rh'), { status: 'ready', name: 'support-rh' });
    });
});

describe('agents evaluated on their examples', () => {
    it('refuses to declare ready an agent whose example fails, naming the example', async () => {
        const { declare, readiness } = factory({ workspaces: { 'support-rh': 'v1' }, failing: { 'support-rh': ['How many RTT days do I get?'] } });
        const result = await declare.execute('support-rh');
        assert.ok(result.status === 'refused' && /^l'exemple « How many RTT days do I get\? » .* échoue /.test(result.reason), JSON.stringify(result));
        assert.equal(await readiness.of('support-rh'), 'draft');
    });

    it('declares ready an agent whose examples all pass', async () => {
        const { declare } = factory({ workspaces: { 'support-rh': 'v1' }, failing: { 'support-rh': [] } });
        assert.deepEqual(await declare.execute('support-rh'), { status: 'ready', name: 'support-rh' });
    });

    it('shows how many examples pass next to the state of an evaluated agent only', async () => {
        const { list } = factory({ workspaces: { 'support-rh': 'v1', 'conges-paie': 'v1' }, failing: { 'support-rh': ['How many RTT days do I get?'] } });
        assert.deepEqual(await list.execute(), [
            { name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] },
            {
                name: 'support-rh',
                uid: 'uid-of-support-rh',
                state: 'draft',
                hasWorkspace: true,
                waitsFor: [],
                blockedBy: [],
                evaluation: { passed: 1, total: 2, outOfDate: false }
            }
        ]);
    });
});

describe('page des agents', () => {
    it('donne à un agent publié le lien qui l’ouvre dans le chat', async () => {
        assert.deepEqual((await readAgentsPage('http://localhost:5175')).body, {
            agents: [
                { name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] },
                {
                    name: 'support-rh',
                    state: 'published',
                    hasWorkspace: false,
                    waitsFor: [],
                    blockedBy: [],
                    chatLink: 'http://localhost:5175/?agent=support-rh'
                }
            ]
        });
    });

    it('ne donne aucun lien quand aucun chat n’est configuré', async () => {
        assert.deepEqual((await readAgentsPage(undefined)).body, {
            agents: [
                { name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] },
                { name: 'support-rh', state: 'published', hasWorkspace: false, waitsFor: [], blockedBy: [] }
            ]
        });
    });

    it('ne liste que les agents de l’état demandé', async () => {
        assert.deepEqual((await readAgentsPage(undefined, '/api/agents?state=draft')).body, {
            agents: [{ name: 'conges-paie', uid: 'uid-of-conges-paie', state: 'draft', hasWorkspace: true, waitsFor: [], blockedBy: [] }]
        });
    });

    for (const state of ['in-progress', 'draft', 'ready', 'published']) {
        it(`accepts the state ${state}`, async () => {
            assert.equal((await readAgentsPage(undefined, `/api/agents?state=${state}`)).status, 200);
        });
    }

    it('refuse un état inconnu', async () => {
        assert.equal((await readAgentsPage(undefined, '/api/agents?state=archived')).status, 400);
    });

    it('donne ce que Paul a à faire', async () => {
        assert.deepEqual(await readAgentsPage(undefined, '/api/to-do'), { status: 200, body: { toDo: [{ agent: 'conges-paie', action: 'check' }] } });
    });

    it('does not ask to check a draft on its examples without an evaluator', async () => {
        assert.deepEqual((await readAgentsPage(undefined, '/api/to-do', false)).body, { toDo: [] });
    });
});

describe("nouvelle version d'un agent publié", () => {
    it('ne marque rien quand le brouillon est la définition publiée', () => {
        assert.equal(newVersionOf({ draft: 'd1', ready: 'd1', published: 'd1' }), undefined);
    });

    it('marque un brouillon plus récent que la définition publiée', () => {
        assert.equal(newVersionOf({ draft: 'd2', ready: 'd1', published: 'd1' }), 'draft');
    });

    it('marque prête une nouvelle définition déclarée prête', () => {
        assert.equal(newVersionOf({ draft: 'd2', ready: 'd2', published: 'd1' }), 'ready');
    });

    it('ne marque pas prête une définition dont on ignore si elle tourne', () => {
        assert.equal(newVersionOf({ draft: 'd2', ready: 'd2' }), undefined);
    });

    it("donne la nouvelle version de l'agent publié, l'état restant publié", async () => {
        const { list, declare } = factory({
            workspaces: { 'support-rh': 'v2' },
            published: ['support-rh'],
            publishedDigests: { 'support-rh': digestOf('v1') }
        });
        assert.deepEqual(
            (await list.execute()).map(({ state, newVersion }) => ({ state, newVersion })),
            [{ state: 'published', newVersion: 'draft' }]
        );
        await declare.execute('support-rh');
        assert.deepEqual(
            (await list.execute()).map(({ state, newVersion }) => ({ state, newVersion })),
            [{ state: 'published', newVersion: 'ready' }]
        );
    });

    it('marks no new version on a published agent whose workspace has no definition', async () => {
        const { list } = factory({ started: ['support-rh'], published: ['support-rh'], publishedDigests: { 'support-rh': digestOf('v1') } });
        assert.equal((await list.execute())[0]?.newVersion, undefined);
    });

    it("ne marque pas de nouvelle version sur le brouillon homonyme d'un agent que la factory n'a pas publié", async () => {
        const { list } = factory({ workspaces: { conges: 'v1' }, published: ['conges'], publishedByOthers: ['conges'] });
        assert.deepEqual(
            (await list.execute()).map(({ state, newVersion }) => ({ state, newVersion })),
            [{ state: 'published', newVersion: undefined }]
        );
    });
});
