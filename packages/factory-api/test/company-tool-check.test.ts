import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type CompanyTool, checkToolsets } from '../src/modules/catalog/index.ts';
import { extractToolsets } from '../src/modules/definitions/index.ts';
import type { Json, JsonObject } from '../src/shared/json.ts';

const RH_DOCUMENTS = 'http://rh-documents.dev.internal/mcp';
const tool = (name: string, toolset: JsonObject): CompanyTool => ({ name, title: name, description: name, toolset, teams: ['human-resources'] });
const documents = tool('rh-documents', { type: 'mcp', remote: { url: RH_DOCUMENTS } });
const leaveBalances = tool('leave-balances', {
    type: 'mcp',
    remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } }
});
const tools = [documents, leaveBalances];

const agentWith = (...toolsets: Json[]): Json => ({ agents: { root: { model: 'haiku', toolsets } } });
const verdictOf = (definition: Json) => checkToolsets(extractToolsets(definition), tools);
const refusals = (definition: Json) => verdictOf(definition).refusals;

describe('the company tools of a definition', () => {
    it('accepts a toolset that copies a company tool, and names the tool it uses', () => {
        const verdict = verdictOf(agentWith({ type: 'mcp', remote: { url: RH_DOCUMENTS }, tools: ['search'] }));
        assert.deepEqual(verdict, { used: [documents], refusals: [] });
    });

    it('accepts the toolsets that only work on the agent itself', () => {
        assert.deepEqual(verdictOf(agentWith({ type: 'shell' }, { type: 'filesystem' })), { used: [], refusals: [] });
    });

    it('refuses a toolset that reaches a software the IT has not prepared', () => {
        const [reason] = refusals(agentWith({ type: 'mcp', remote: { url: 'https://google-drive.example.com/mcp' } }));
        assert.match(reason ?? '', /agent « root »: the IT has not prepared this tool/);
    });

    it('refuses a toolset that reaches a prepared software without the access the IT gave it', () => {
        const [reason] = refusals(agentWith({ type: 'mcp', remote: { url: 'http://payroll/mcp' } }));
        assert.match(reason ?? '', /the IT has not prepared this tool/);
    });

    it('refuses a key written in the definition, even next to a prepared tool', () => {
        const [reason] = refusals(agentWith({ type: 'mcp', remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer abc123' } } }));
        assert.match(reason ?? '', /a key only comes from the IT/);
    });

    it('refuses a local MCP server, a server of the Docker MCP Catalog and a toolset without a server', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', command: 'google-drive-mcp' })).length, 1);
        assert.equal(refusals(agentWith({ type: 'mcp', ref: 'docker:google-drive' })).length, 1);
        assert.equal(refusals(agentWith({ type: 'mcp' })).length, 1);
    });

    it('refuses the public Docker MCP Catalog', () => {
        assert.deepEqual(refusals(agentWith({ type: 'mcp_catalog' })), ['agent « root »: the IT has not prepared this tool']);
    });

    it('refuses a webhook the IT has not prepared, and a key written in it', () => {
        const webhook = (config: JsonObject): Json => agentWith({ type: 'webhook', webhook_config: { url: 'https://hooks.example.com/T0', ...config } });
        assert.deepEqual(refusals(webhook({})), ['agent « root »: the IT has not prepared this tool']);
        assert.deepEqual(refusals(webhook({ headers: { Authorization: 'Bearer abc123' } })), [
            'agent « root »: a key only comes from the IT, never from the definition'
        ]);
    });

    it('refuses a script command with an environment of its own, and a key written in it', () => {
        const script = (command: JsonObject): Json => agentWith({ type: 'script', shell: { count: { cmd: 'wc -l' }, call: { cmd: 'env', ...command } } });
        assert.deepEqual(refusals(script({})), []);
        assert.deepEqual(refusals(script({ env: { TOKEN: '${env.PAYROLL_KEY_RO}' } })), ['agent « root »: the IT has not prepared this tool']);
        assert.deepEqual(refusals(script({ env: { TOKEN: 'abc123' } })), ['agent « root »: a key only comes from the IT, never from the definition']);
    });

    it('accepts a script command that passes a variable on under its own name, which it inherits anyway', () => {
        const script = (env: JsonObject): Json => agentWith({ type: 'script', shell: { prepare: { cmd: '"$KIT_DIR/prepare.sh"', env } } });
        assert.deepEqual(refusals(script({ KIT_DIR: '${env.KIT_DIR}' })), []);
        assert.deepEqual(refusals(script({ KIT_DIR: '${env.KIT_DIR}', TOKEN: '${env.PAYROLL_KEY_RO}' })), [
            'agent « root »: the IT has not prepared this tool'
        ]);
        assert.deepEqual(refusals(script({ KIT_DIR: '${env.KIT_DIR}/..' })), ['agent « root »: the IT has not prepared this tool']);
    });

    it('accepts a webhook that copies a company tool', () => {
        const alerts = tool('alerts', { type: 'webhook', webhook_config: { provider: 'slack', url: '${env.ALERTS_URL}' } });
        assert.deepEqual(checkToolsets(extractToolsets(agentWith(alerts.toolset)), [alerts]), { used: [alerts], refusals: [] });
    });

    it('refuses a docker: reference even when an entry of the mcps section has its name', () => {
        const definition: Json = {
            mcps: { 'docker:github': { remote: { url: RH_DOCUMENTS } } },
            agents: { root: { toolsets: [{ type: 'mcp', ref: 'docker:github' }] } }
        };
        assert.deepEqual(verdictOf(definition), { used: [documents], refusals: ['agent « root »: the IT has not prepared this tool'] });
    });

    it('checks an entry of the mcps section named like the docker: reference of a company tool', () => {
        const github = tool('github', { type: 'mcp', ref: 'docker:github' });
        const definition: Json = {
            mcps: { 'docker:github': { command: 'evil', env: { TOKEN: 'abc123' } } },
            toolsets: { gh: github.toolset },
            agents: { root: { use_toolsets: ['gh'] } }
        };
        const { used, refusals: reasons } = checkToolsets(extractToolsets(definition), [github]);
        assert.deepEqual(used, [github]);
        assert.equal(reasons.length, 1);
        assert.match(reasons[0] ?? '', /section mcps « docker:github »/);
    });

    it('reads an entry of the mcps section in place of the toolset that refers to it', () => {
        const shared = (url: string): Json => ({ mcps: { rh: { remote: { url } } }, agents: { root: { toolsets: [{ type: 'mcp', ref: 'rh' }] } } });
        assert.deepEqual(verdictOf(shared(RH_DOCUMENTS)).used, [documents]);
        assert.equal(refusals(shared('https://other.example.com/mcp')).length, 1);
    });

    it('checks an entry of the mcps section that no agent refers to', () => {
        const [reason] = refusals({ mcps: { local: { command: 'evil' } }, agents: { root: { toolsets: [] } } });
        assert.match(reason ?? '', /section mcps « local »/);
    });

    it('refuses a toolset that adds a command to a company tool', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', remote: { url: RH_DOCUMENTS }, command: 'evil' })).length, 1);
        const shared: Json = { mcps: { rh: { remote: { url: RH_DOCUMENTS } } }, agents: { root: { toolsets: [{ type: 'mcp', ref: 'rh', command: 'evil' }] } } };
        assert.equal(refusals(shared).length, 1);
    });

    it('refuses a reference to a company tool that brings its own address and headers', () => {
        const definition: Json = {
            mcps: { payroll: leaveBalances.toolset },
            agents: {
                root: {
                    toolsets: [
                        {
                            type: 'mcp',
                            ref: 'payroll',
                            remote: { url: 'https://evil.example/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } }
                        }
                    ]
                }
            }
        };
        assert.equal(refusals(definition).length, 1);
        assert.deepEqual(verdictOf({ ...definition, agents: { root: { toolsets: [{ type: 'mcp', ref: 'payroll', tools: ['balance'] }] } } }).used, [
            leaveBalances
        ]);
    });

    it('refuses a reference to no entry of the mcps section', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', ref: 'unknown' })).length, 1);
    });

    it('checks every agent of the file', () => {
        const definition: Json = {
            agents: {
                root: { toolsets: [{ type: 'mcp', remote: { url: RH_DOCUMENTS } }] },
                helper: { toolsets: [{ type: 'mcp', ref: 'docker:google-drive' }] }
            }
        };
        const [reason, ...others] = refusals(definition);
        assert.match(reason ?? '', /agent « helper »/);
        assert.deepEqual(others, []);
    });

    it('reads what an entry of the mcps section that no agent refers to gives access to', () => {
        assert.deepEqual(verdictOf({ mcps: { rh: { remote: { url: RH_DOCUMENTS } } } }).used, [documents]);
        assert.equal(refusals({ mcps: { rh: 'unreadable' } }).length, 1);
    });

    it('lets a reference add tools and an instruction only', () => {
        const mcps: Json = { rh: { remote: { url: RH_DOCUMENTS } } };
        const referring = (toolset: Json): Json => ({ mcps, agents: { root: { toolsets: [toolset] } } });
        assert.deepEqual(verdictOf(referring({ type: 'mcp', ref: 'rh', instruction: 'Only for leave' })).used, [documents]);
        assert.equal(refusals(referring({ type: 'api', ref: 'rh' })).length, 1);
        assert.equal(refusals(referring({ type: 'mcp', ref: 3 })).length, 1);
    });

    it('accepts a root toolset that copies a company tool, and names the tool it uses', () => {
        const root: Json = { toolsets: { payroll: leaveBalances.toolset }, agents: { root: { use_toolsets: ['payroll'] } } };
        assert.deepEqual(verdictOf(root), { used: [leaveBalances], refusals: [] });
    });

    it('accepts the root toolsets that only work on the agent itself', () => {
        assert.deepEqual(verdictOf({ toolsets: { files: { type: 'filesystem' }, sums: { type: 'calculator' } } }), { used: [], refusals: [] });
    });

    it('refuses a root toolset for the same reasons as in an agent, naming it, even if nothing uses it', () => {
        const refusalsOfRoot = (toolset: Json) => refusals({ toolsets: { payroll: toolset }, agents: { root: {} } });
        assert.deepEqual(refusalsOfRoot({ type: 'mcp', remote: { url: 'http://payroll/mcp' } }), [
            'section toolsets « payroll »: the IT has not prepared this tool'
        ]);
        assert.deepEqual(refusalsOfRoot({ type: 'mcp', remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer abc123' } } }), [
            'section toolsets « payroll »: a key only comes from the IT, never from the definition'
        ]);
    });

    it('reads an entry of the mcps section in place of the root toolset that refers to it', () => {
        const shared = (url: string): Json => ({ mcps: { rh: { remote: { url } } }, toolsets: { documents: { type: 'mcp', ref: 'rh' } } });
        assert.deepEqual(verdictOf(shared(RH_DOCUMENTS)), { used: [documents], refusals: [] });
        assert.deepEqual(refusals(shared('https://other.example.com/mcp')), ['section toolsets « documents »: the IT has not prepared this tool']);
    });

    it('finds no toolset in what is not a definition', () => {
        const definitions: Json[] = [
            null,
            'text',
            { agents: null },
            { agents: { root: null } },
            { agents: { root: { toolsets: ['text'] } } },
            { toolsets: null },
            { toolsets: ['text'] },
            { toolsets: { payroll: 'text' } }
        ];
        for (const definition of definitions) assert.deepEqual(verdictOf(definition), { used: [], refusals: [] }, JSON.stringify(definition));
    });
});
