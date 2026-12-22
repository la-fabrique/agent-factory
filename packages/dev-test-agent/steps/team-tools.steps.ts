import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { browseCompanyTools, openCompanyTool, readAgentTools, teamsOf } from './clients/company-tools.ts';
import { declareAgentReady, findAgentState, submitAgentDefinition, waitForToolsCheck, waitUntilDeactivated } from './clients/factory.ts';
import { type CompanyTool, enterAccess, prepareCompanyTool, remoteMcp, removeAccess, withdrawCompanyTool } from './clients/it.ts';
import { expectReplies, imposeReplies } from './clients/llm.ts';
import type { ScenarioWorld } from './world.ts';

// Two tools of the same payroll software: the IT gives each its own key, read-only for the leave balances.
const PAYROLL = 'http://payroll.dev.internal/mcp';
const TOOLS: Record<string, CompanyTool & { variable: string }> = {
    'Leave balances': {
        name: 'leave-balances',
        title: 'Leave balances',
        description: "Reads each employee's leave balance in the payroll software",
        toolset: remoteMcp(PAYROLL, { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' }),
        variable: 'PAYROLL_KEY_RO'
    },
    'Payroll data': {
        name: 'payroll-data',
        title: 'Payroll data',
        description: 'Reads and changes the payroll',
        toolset: remoteMcp(PAYROLL, { Authorization: 'Bearer ${env.PAYROLL_KEY_RW}' }),
        variable: 'PAYROLL_KEY_RW'
    }
};
// The assistant's scripted definition for each tool, in the LLM mock.
const FINISH_WITH: Record<string, string> = { 'Leave balances': 'finish-conges-with-leave-balances', 'Payroll data': 'finish-conges-with-payroll-data' };
export const LEAVE_AGENT = 'conges';

export const toolOf = (title: string) => {
    const tool = TOOLS[title];
    if (tool === undefined) throw new Error(`no tool "${title}" in the scenarios`);
    return tool;
};
export const toolOfName = (name: string) => {
    const tool = Object.values(TOOLS).find(candidate => candidate.name === name);
    if (tool === undefined) throw new Error(`no tool named "${name}" in the scenarios`);
    return tool;
};
const personOf = (name: string): string => name.toLowerCase();

/** The value the IT enters for the tool's key; a replaced key is the next version. */
export const keyOf = (title: string, version = 1): string => `${toolOf(title).name}-key${version === 1 ? '' : `-${version}`}`;

const leaveAgentYaml = (toolsets: Record<string, unknown>[]): string =>
    JSON.stringify({
        agents: { root: { model: 'haiku', description: 'Gives employees their leave balance', instruction: 'Answer about leave.', toolsets } },
        models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
    });

Given(
    'the IT has prepared the tool {quoted} for the {quoted} team and the tool {quoted} for the {quoted} team',
    async (first: string, firstTeam: string, second: string, secondTeam: string) => {
        for (const [title, team] of [
            [first, firstTeam],
            [second, secondTeam]
        ] as const) {
            const tool = toolOf(title);
            await prepareCompanyTool(tool, [team]);
            await enterAccess(tool.name, { [tool.variable]: keyOf(title) });
        }
    }
);

Given('{word} is in the {quoted} team', async (person: string, team: string) => {
    assert.ok((await teamsOf(personOf(person))).includes(team), `${person}'s teams: ${await teamsOf(personOf(person))}`);
});

// Its shell is what the published agent shows its environment with.
/** The leave agent, a draft whose definition uses the tool. */
export async function draftLeaveAgent(title: string): Promise<void> {
    await submitAgentDefinition(LEAVE_AGENT, leaveAgentYaml([{ type: 'shell' }, toolOf(title).toolset]));
}

export async function prepareLeaveAgent(world: ScenarioWorld, title: string): Promise<void> {
    await draftLeaveAgent(title);
    await declareAgentReady(LEAVE_AGENT);
    world.readyAgent = LEAVE_AGENT;
}

Given('the leave agent is ready and uses the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    await prepareLeaveAgent(this, title);
});

Given('the leave agent is ready and uses no tool', async function (this: ScenarioWorld) {
    await submitAgentDefinition(LEAVE_AGENT, leaveAgentYaml([{ type: 'filesystem' }]));
    await declareAgentReady(LEAVE_AGENT);
    this.readyAgent = LEAVE_AGENT;
});

// With an agent published, the withdrawal counts once the factory has had the time to notice it.
Given('the IT withdraws the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    await withdrawCompanyTool(toolOf(title).name);
    if (this.publishedTool === undefined) return;
    if (this.publishedTool !== title) await waitForToolsCheck();
    else assert.ok(await waitUntilDeactivated(LEAVE_AGENT), `the factory did not deactivate ${LEAVE_AGENT}`);
});

Given('the IT keeps the tool {quoted} for the {quoted} team', async (title: string, team: string) => {
    await prepareCompanyTool(toolOf(title), [team]);
});

Given('the IT has not entered the access of the tool {quoted}', async (title: string) => {
    await removeAccess(toolOf(title).name);
});

When('{word} browses the tools in the factory', async function (this: ScenarioWorld, person: string) {
    const { value, raw } = await browseCompanyTools(personOf(person));
    this.companyTools = { page: 'list', tools: value, agents: [], raw };
});

When('Paul opens the tool {quoted} in the factory', async function (this: ScenarioWorld, title: string) {
    const { value, raw } = await openCompanyTool('paul', toolOf(title).name);
    this.companyTools = { page: 'tool', tools: [value.tool], agents: value.agents, raw };
});

When('Paul opens the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    const { value, raw } = await readAgentTools('paul', agent);
    this.companyTools = { page: 'agent', tools: value, agents: [agent], raw };
});

const shownTitles = (world: ScenarioWorld): string[] => world.companyTools?.tools.map(tool => tool.title) ?? [];

Then('the factory shows the tool {quoted}', function (this: ScenarioWorld, title: string) {
    assert.ok(shownTitles(this).includes(title), `tools shown: ${shownTitles(this)}`);
});

Then('the factory does not show the tool {quoted}', function (this: ScenarioWorld, title: string) {
    assert.ok(!shownTitles(this).includes(title), `tools shown: ${shownTitles(this)}`);
});

Then('Julie sees that her team has no tool', function (this: ScenarioWorld) {
    assert.deepEqual(shownTitles(this), []);
});

Then('Paul reads what the tool {quoted} does', function (this: ScenarioWorld, title: string) {
    const shown = this.companyTools?.tools.find(tool => tool.title === title);
    assert.equal(shown?.description, toolOf(title).description);
});

export function assertHoldsNoAccess(raw: string, title: string): void {
    for (const secret of [toolOf(title).variable, keyOf(title), PAYROLL, 'Authorization']) {
        assert.ok(!raw.includes(secret), `the factory shows "${secret}": ${raw}`);
    }
}

Then('nothing the factory shows holds the access of the tool {quoted}', function (this: ScenarioWorld, title: string) {
    assertHoldsNoAccess(this.companyTools?.raw ?? '', title);
});

// On the page of a tool, the agents that use it; on the page of an agent, the tools it uses.
Then('the factory shows that the agent {quoted} uses the tool {quoted}', function (this: ScenarioWorld, agent: string, title: string) {
    assert.ok(this.companyTools?.agents.includes(agent), `agents shown: ${this.companyTools?.agents}`);
    assert.ok(shownTitles(this).includes(title), `tools shown: ${shownTitles(this)}`);
});

Then('Paul sees that the agent {quoted} uses no tool', function (this: ScenarioWorld, agent: string) {
    assert.deepEqual(this.companyTools?.agents, [agent]);
    assert.deepEqual(shownTitles(this), []);
});

Given("Paul has answered all the assistant's questions about the leave agent", async function (this: ScenarioWorld) {
    await expectReplies('recap-conges');
    await this.paulWrites('Je veux un agent qui donne à chaque salarié son solde de congés');
    await this.paulWrites('Il sera utilisé par tous les salariés. Il lit le solde de congés dans le logiciel de paie, sans rien modifier.');
});

const finishWith = async (world: ScenarioWorld, scenario: string): Promise<'skipped' | undefined> => {
    if ((await imposeReplies(scenario)) === 'skipped') return 'skipped';
    await world.paulWrites("C'est bon pour moi, termine la définition.");
    return undefined;
};

When('the assistant finishes a definition that uses the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    return finishWith(this, FINISH_WITH[title] ?? `no definition scripted for "${title}"`);
});

When('the assistant finishes a definition that reaches the payroll software without a tool', async function (this: ScenarioWorld) {
    return finishWith(this, 'finish-conges-without-a-tool');
});

When('the assistant finishes a definition that uses the tool {quoted} with a key of its own', async function (this: ScenarioWorld, _title: string) {
    return finishWith(this, 'finish-conges-with-its-own-key');
});

Then('the definition of the leave agent is presented to Paul as valid', async () => {
    assert.equal(await findAgentState(LEAVE_AGENT), 'draft');
});

Then('Paul sees that the IT has not prepared this tool', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), /the IT has not prepared this tool/);
});

Then('Paul sees that his team may not use the tool {quoted}', function (this: ScenarioWorld, title: string) {
    assert.ok(this.lastReply().includes(`your team may not use the tool « ${title} »`), this.lastReply());
});

Then('Paul sees that a key only comes from the IT', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), /a key only comes from the IT/);
});

Then('Paul sees that the access of the tool {quoted} is missing', function (this: ScenarioWorld, title: string) {
    assert.ok(this.lastReply().includes(`the access of the tool « ${title} » is missing`), this.lastReply());
});
