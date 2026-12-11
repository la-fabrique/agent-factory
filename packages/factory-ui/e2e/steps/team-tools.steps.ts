import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';

// Two tools of the same payroll software, each with its own key: the browser never sees either.
const PAYROLL = 'http://payroll.dev.internal/mcp';
const payrollTool = (name: string, title: string, description: string, variable: string) => ({
    name,
    title,
    description,
    toolset: {
        type: 'mcp',
        allow_private_ips: true,
        remote: { url: PAYROLL, transport_type: 'streamable', headers: { Authorization: `Bearer \${env.${variable}}` } }
    }
});
const TOOLS: Record<string, ReturnType<typeof payrollTool>> = {
    'Leave balances': payrollTool('leave-balances', 'Leave balances', "Reads each employee's leave balance in the payroll software", 'PAYROLL_KEY_RO'),
    'Payroll data': payrollTool('payroll-data', 'Payroll data', 'Reads and changes the payroll', 'PAYROLL_KEY_RW')
};
const toolOf = (title: string) => {
    const tool = TOOLS[title];
    if (tool === undefined) throw new Error(`no tool "${title}" in the scenarios`);
    return tool;
};

Given(
    'the IT has prepared the tool {string} for the {string} team and the tool {string} for the {string} team',
    async ({ stack }, first: string, firstTeam: string, second: string, secondTeam: string) => {
        await stack.prepareCompanyTool(toolOf(first), [firstTeam]);
        await stack.prepareCompanyTool(toolOf(second), [secondTeam]);
    }
);

// The development realm puts Paul in the HR team; the browser signs him in with it.
Given('Paul is in the {string} team', ({ paul: _paul }, _team: string) => undefined);

Given('the leave agent is ready and uses the tool {string}', async ({ stack }, title: string) => {
    const definition = {
        agents: {
            root: { model: 'haiku', description: 'Gives employees their leave balance', instruction: 'Answer about leave.', toolsets: [toolOf(title).toolset] }
        },
        models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
    };
    await stack.submitAgentDefinition('conges', JSON.stringify(definition));
    await stack.declareAgentReady('conges');
});

When('Paul browses the tools in the factory', async ({ paul }) => {
    await paul.opens('/mcp-servers');
});

When('Paul opens the agent {string} in the factory', async ({ paul }, agent: string) => {
    await paul.opens(`/agents/${agent}`);
});

Then('the factory shows the tool {string}', async ({ paul }, title: string) => {
    await expect(paul.mcpServerNames().filter({ hasText: title })).toBeVisible();
});

Then('the factory does not show the tool {string}', async ({ paul }, title: string) => {
    await expect(paul.mcpServerNames().first()).toBeVisible();
    await expect(paul.mcpServerNames().filter({ hasText: title })).toHaveCount(0);
});

// The agent's page lists the tools it uses.
Then('the factory shows that the agent {string} uses the tool {string}', async ({ paul }, _agent: string, title: string) => {
    await expect(paul.page.locator(`[data-section="agent-tools"] [data-tool="${toolOf(title).name}"]`)).toHaveText(title);
});
