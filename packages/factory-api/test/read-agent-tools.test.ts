import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import { ReadAgentTools } from '../src/modules/definitions/index.ts';

const leaveBalances: CompanyTool = {
    name: 'leave-balances',
    title: 'Leave balances',
    description: 'Reads the leave balances',
    toolset: { type: 'mcp', remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } } },
    teams: ['human-resources']
};
const CONGES = `agents:
  root:
    model: haiku
    toolsets:
      - type: mcp
        tools: [balance]
        remote:
          url: http://payroll/mcp
          headers:
            Authorization: Bearer \${env.PAYROLL_KEY_RO}
`;
const drafts: Record<string, string | undefined> = { conges: CONGES, absences: CONGES, 'support-rh': 'agents:\n  root:\n    model: haiku\n', empty: undefined };

const read = new ReadAgentTools({
    catalog: { list: () => Promise.resolve([leaveBalances]) },
    parser: new YamlDefinitionParser(),
    drafts: { names: () => Promise.resolve(Object.keys(drafts)), draftOf: name => Promise.resolve(drafts[name]) }
});

describe('the company tools of the agents', () => {
    it('gives the tools an agent uses, by their name and never their access', async () => {
        assert.deepEqual(await read.toolsOf('conges'), [{ name: 'leave-balances', title: 'Leave balances', description: 'Reads the leave balances' }]);
    });

    it('gives no tool for an agent without one or without a definition', async () => {
        assert.deepEqual(await read.toolsOf('support-rh'), []);
        assert.deepEqual(await read.toolsOf('empty'), []);
    });

    it('knows no agent the factory does not keep', async () => {
        assert.equal(await read.toolsOf('unknown'), undefined);
    });

    it('gives the agents that use a tool, sorted', async () => {
        assert.deepEqual(await read.agentsUsing('leave-balances'), ['absences', 'conges']);
        assert.deepEqual(await read.agentsUsing('payroll-data'), []);
    });
});
