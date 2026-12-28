import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCompanyToolsHandler, createWorkspaceHandler } from '../src/api/rest/index.ts';
import { type CompanyTool, ListCompanyTools } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import { ReadAgentTools } from '../src/modules/definitions/index.ts';
import { AgentWorkspaces, ReadWorkspace, StartAgent } from '../src/modules/workspaces/index.ts';
import { bearerOf, callRoute } from './call-route.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

const NEED = 'Answers about leave and RTT days';
const RH_DOCUMENTS: CompanyTool = {
    name: 'rh-documents',
    title: 'HR documents',
    description: 'Searches the HR documents',
    toolset: { type: 'mcp', remote: { url: 'http://documents/mcp', headers: { Authorization: 'Bearer ${env.DOCUMENTS_KEY}' } } },
    teams: ['human-resources']
};
const DEFINITION = JSON.stringify({ agents: { root: { model: 'haiku', toolsets: [RH_DOCUMENTS.toolset] } } });

// The agent support-rh, whose need is written and which has no definition yet.
async function factory(catalog = { list: async () => [RH_DOCUMENTS] }) {
    const storage = inMemoryStorage();
    await new StartAgent(storage).execute('support-rh');
    await storage.write('support-rh', 'need.md', NEED);
    const workspaces = new AgentWorkspaces(storage);
    const handlers = [
        createWorkspaceHandler(new ReadWorkspace(storage), workspaces),
        createCompanyToolsHandler({
            listCompanyTools: new ListCompanyTools(catalog),
            readAgentTools: new ReadAgentTools({ catalog, parser: new YamlDefinitionParser(), drafts: workspaces }),
            workspaces
        })
    ];
    const call = (path: string, init?: RequestInit) => callRoute(handlers, path, init);
    return { storage, workspaces, call, read: (path: string) => call(`/api/agents/${path}`) };
}

describe('reading an agent as an evaluator does', () => {
    it('gives the files, the need and the tools of an agent without a definition, under its uid', async () => {
        const { workspaces, read } = await factory();
        const uid = await workspaces.uidOf('support-rh');
        assert.deepEqual(await read('support-rh/files'), { status: 200, body: { agent: 'support-rh', uid, files: ['need.md'] } });
        assert.deepEqual(await read('support-rh/files/need.md'), { status: 200, body: { agent: 'support-rh', uid, path: 'need.md', content: NEED } });
        assert.deepEqual(await read('support-rh/tools'), { status: 200, body: { uid, tools: [] } });
    });

    it('gives the definition, and what each company tool does without its access', async () => {
        const { workspaces, read } = await factory();
        await workspaces.saveDefinition('support-rh', DEFINITION);
        const uid = await workspaces.uidOf('support-rh');
        assert.equal((await read('support-rh/files/support-rh.yaml')).body.content, DEFINITION);
        assert.deepEqual((await read('support-rh/tools')).body, {
            uid,
            tools: [{ name: 'rh-documents', title: 'HR documents', description: 'Searches the HR documents' }]
        });
    });

    it('reads a file in a folder, its slash percent-encoded or not', async () => {
        const { storage, read } = await factory();
        await storage.write('support-rh', 'scripts/leave.sh', 'echo 25');
        for (const path of ['scripts/leave.sh', 'scripts%2Fleave.sh']) assert.equal((await read(`support-rh/files/${path}`)).body.content, 'echo 25', path);
    });

    for (const path of ['files', 'files/need.md', 'tools']) {
        it(`says that a deleted agent is unknown on ${path}`, async () => {
            const { workspaces, read } = await factory();
            await workspaces.delete('support-rh');
            const { status, body } = await read(`support-rh/${path}`);
            assert.equal(status, 404);
            assert.equal(body.unknown, true);
            assert.equal(typeof body.error, 'string');
        });
    }

    it('does not say that the agent is unknown when only the file is missing or outside its workspace', async () => {
        const { read } = await factory();
        for (const path of ['support-rh.yaml', '..%2F.ready%2Fsupport-rh', '%zz']) {
            const { status, body } = await read(`support-rh/files/${path}`);
            assert.equal(status, 404, path);
            assert.equal(body.unknown, undefined, path);
            assert.equal(typeof body.error, 'string', path);
        }
    });

    it('does not say that an agent whose name is unreadable is unknown', async () => {
        const { status, body } = await (await factory()).read('%zz/files');
        assert.equal(status, 404);
        assert.equal(body.unknown, undefined);
    });

    it('only reads, and leaves any other address to the next handler', async () => {
        const { call } = await factory();
        assert.equal((await call('/api/agents/support-rh/files', { method: 'DELETE' })).status, 405);
        assert.deepEqual(await call('/api/agents/support-rh/tools', { method: 'POST' }), { status: 404, body: {} });
        for (const path of [
            '/other/api/agents/support-rh/files',
            '/api/agents/support-rh/filesystem',
            '/other/api/agents/support-rh/tools',
            '/api/agents/support-rh/tools/x'
        ])
            assert.deepEqual(await call(path), { status: 404, body: {} }, path);
    });

    it('does not say that the agent is unknown when the company tools cannot be read', async () => {
        const { read } = await factory({ list: () => Promise.reject(new Error('registry unreachable')) });
        const { status, body } = await read('support-rh/tools');
        assert.equal(status, 503);
        assert.equal(body.unknown, undefined);
    });
});

describe('reading an agent when the storage fails', () => {
    const fail = () => Promise.reject(new Error('EIO'));

    it('still gives the files and the tools, without a uid, when the uid cannot be read', async () => {
        const { storage, workspaces, read } = await factory();
        await workspaces.saveDefinition('support-rh', DEFINITION);
        storage.uidOf = fail;
        assert.deepEqual(await read('support-rh/files'), { status: 200, body: { agent: 'support-rh', files: ['need.md', 'support-rh.yaml'] } });
        assert.deepEqual(await read('support-rh/files/need.md'), { status: 200, body: { agent: 'support-rh', path: 'need.md', content: NEED } });
        const { status, body } = await read('support-rh/tools');
        assert.equal(status, 200);
        assert.deepEqual(Object.keys(body), ['tools']);
    });

    for (const [uid, failures] of [
        ['with its uid', {}],
        ['without its uid', { uidOf: fail }]
    ] as const) {
        it(`does not pass an agent whose workspace cannot be read for an unknown or empty one, ${uid}`, async () => {
            const { storage, read } = await factory();
            Object.assign(storage, { names: async () => [], files: async () => undefined }, failures);
            for (const path of ['files', 'tools']) {
                const { status, body } = await read(`support-rh/${path}`);
                assert.equal(status, 503, path);
                assert.deepEqual(Object.keys(body), ['error'], path);
            }
        });
    }
});

describe('reading the files of an agent when the database is unreachable', () => {
    it('answers 503 with a reason, and says nothing of the database', async () => {
        const { storage, read } = await factory();
        const refused = () => Promise.reject(new Error('connect ECONNREFUSED 10.0.0.1:5432'));
        Object.assign(storage, { uidOf: refused, files: refused, read: refused });
        for (const path of ['files', 'files/need.md']) {
            const { status, body } = await read(`support-rh/${path}`);
            assert.equal(status, 503, path);
            assert.deepEqual(Object.keys(body), ['error'], path);
            assert.doesNotMatch(String(body.error), /ECONNREFUSED/);
        }
    });
});

describe('reading an agent while another one takes its name', () => {
    it('never gives what it read of the first agent under the uid of the second', async () => {
        const { storage, workspaces } = await factory();
        let replaced = false;
        const read = await workspaces.readUnderUid('support-rh', async () => {
            const need = await storage.read('support-rh', 'need.md');
            if (!replaced) {
                replaced = true;
                await workspaces.delete('support-rh');
                await new StartAgent(storage).execute('support-rh');
                await storage.write('support-rh', 'need.md', 'Another need');
            }
            return need;
        });
        assert.deepEqual(read, { uid: await workspaces.uidOf('support-rh'), value: 'Another need' });
    });

    it('knows no agent deleted during the reading', async () => {
        const { workspaces } = await factory();
        assert.equal(await workspaces.readUnderUid('support-rh', () => workspaces.delete('support-rh')), undefined);
    });
});

describe('reading the company tools of a team', () => {
    const as = (groups: string[]) => ({ headers: { authorization: bearerOf({ groups }) } });
    const SUMMARY = { name: 'rh-documents', title: 'HR documents', description: 'Searches the HR documents' };

    it('gives the tools of the teams of the person, without their access', async () => {
        const { call } = await factory();
        assert.deepEqual(await call('/api/company-tools', as(['human-resources'])), { status: 200, body: { tools: [SUMMARY] } });
        assert.deepEqual(await call('/api/company-tools', as(['sales'])), { status: 200, body: { tools: [] } });
    });

    it('gives a tool with the agents that use it, to its teams only', async () => {
        const { call, workspaces } = await factory();
        await workspaces.saveDefinition('support-rh', DEFINITION);
        const path = '/api/company-tools/rh%2Ddocuments';
        assert.deepEqual(await call(path, as(['human-resources'])), { status: 200, body: { tool: SUMMARY, agents: ['support-rh'] } });
        assert.equal((await call(path, as(['sales']))).status, 404);
    });

    it('answers 503 with the reason when the registry is unreachable', async () => {
        const { call } = await factory({ list: () => Promise.reject(new Error('registry unreachable')) });
        assert.deepEqual(await call('/api/company-tools'), { status: 503, body: { error: 'registry unreachable' } });
    });

    it('leaves any other address to the next handler', async () => {
        const { call } = await factory();
        for (const path of ['/other/api/company-tools/x', '/api/company-tools/x/y']) assert.deepEqual(await call(path), { status: 404, body: {} }, path);
    });
});
