import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type CompanyTool, carriesAccess, findCompanyToolOf, holdsKeyOfItsOwn, ListCompanyTools, variablesOf } from '../src/modules/catalog/index.ts';
import type { JsonObject } from '../src/shared/json.ts';

const leaveBalances: CompanyTool = {
    name: 'leave-balances',
    title: 'Leave balances',
    description: 'Reads the leave balances',
    toolset: {
        type: 'mcp',
        remote: { url: 'http://payroll.internal/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } }
    },
    teams: ['human-resources']
};
const payrollData: CompanyTool = {
    ...leaveBalances,
    name: 'payroll-data',
    title: 'Payroll data',
    toolset: { type: 'mcp', remote: { url: 'http://payroll.internal/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RW}' } } },
    teams: ['payroll-managers']
};
const documents: CompanyTool = { ...leaveBalances, name: 'rh-documents', title: 'Documents RH', toolset: { type: 'mcp', remote: { url: 'http://rh/mcp' } } };
const tools = [leaveBalances, payrollData, documents];

describe('the access of a toolset', () => {
    it('finds the company tool whose access the toolset copies, whatever its tools and the order of its fields', () => {
        const copied = {
            remote: { headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' }, url: 'http://payroll.internal/mcp' },
            type: 'mcp',
            tools: ['balance']
        };
        assert.equal(findCompanyToolOf(copied, tools)?.name, 'leave-balances');
        assert.equal(findCompanyToolOf({ ...copied, instruction: 'Only for leave' }, tools)?.name, 'leave-balances');
        const [first, second]: JsonObject[] = [{ servers: [{ a: 1, b: 2 }] }, { servers: [{ b: 2, a: 1 }] }];
        assert.equal(findCompanyToolOf(first ?? {}, [{ ...documents, toolset: second ?? {} }])?.name, 'rh-documents');
    });

    it('tells two tools of the same software apart by their variables', () => {
        assert.equal(findCompanyToolOf(payrollData.toolset, tools)?.name, 'payroll-data');
    });

    it('finds no company tool for a toolset that reaches the software without the access the IT prepared', () => {
        assert.equal(findCompanyToolOf({ type: 'mcp', remote: { url: 'http://payroll.internal/mcp' } }, tools), undefined);
    });

    it('sees a key written in a header or in the environment, not a variable the IT fills', () => {
        assert.equal(holdsKeyOfItsOwn({ type: 'mcp', remote: { url: 'http://x/mcp', headers: { Authorization: 'Bearer abc123' } } }), true);
        assert.equal(holdsKeyOfItsOwn({ type: 'mcp', command: 'paie', env: { TOKEN: 'abc123' } }), true);
        assert.equal(holdsKeyOfItsOwn({ type: 'api', servers: [{ headers: { Authorization: 'Bearer abc123' } }] }), true);
        assert.equal(holdsKeyOfItsOwn(leaveBalances.toolset), false);
    });

    it('gives the variables a toolset needs', () => {
        assert.deepEqual(variablesOf(leaveBalances.toolset), ['PAYROLL_KEY_RO']);
        assert.deepEqual(variablesOf(documents.toolset), []);
        assert.deepEqual(variablesOf({ url: '${env.KEY}', env: { KEY: '${env.KEY}' } }), ['KEY']);
    });

    it('leaves the toolsets that only work on the agent itself open to every agent', () => {
        assert.equal(carriesAccess({ type: 'filesystem' }), false);
        assert.equal(carriesAccess({ type: 'shell' }), false);
        assert.equal(carriesAccess({ type: 'mcp', ref: 'docker:duckduckgo' }), true);
        assert.equal(carriesAccess({ type: 'api', api_config: { endpoint: 'http://x' } }), true);
    });

    it('sees a toolset that reaches outside the agent by its type alone, or by one field whatever its type', () => {
        for (const type of ['mcp', 'api', 'openapi', 'a2a']) assert.equal(carriesAccess({ type }), true, type);
        for (const field of ['remote', 'url', 'command', 'ref', 'headers', 'env', 'api_config', 'endpoint'])
            assert.equal(carriesAccess({ type: 'shell', [field]: 'x' }), true, field);
    });
});

describe('the company tools of a team', () => {
    const catalog = new ListCompanyTools({ list: () => Promise.resolve(tools) });

    it('gives a creator the tools of his teams only', async () => {
        assert.deepEqual(
            (await catalog.ofTeams(['sales', 'human-resources'])).map(tool => tool.name),
            ['leave-balances', 'rh-documents']
        );
    });

    it('gives every tool, whatever the team', async () => {
        assert.deepEqual(await catalog.all(), tools);
    });

    it('gives nothing to a team the IT prepared no tool for', async () => {
        assert.deepEqual(await catalog.ofTeams(['sales']), []);
    });

    it("gives the assistant the tools of the creator's teams with the toolset it copies, which names its keys only", async () => {
        assert.deepEqual(
            await catalog.preparedTools(['human-resources']),
            tools.filter(tool => tool.teams.includes('human-resources')).map(({ name, title, description, toolset }) => ({ name, title, description, toolset }))
        );
    });
});
