import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { sendToAgent } from './clients/agent-registry.ts';
import { readAllFactoryFiles } from './clients/definitions-volume.ts';
import { findAgentState, listAgents } from './clients/factory.ts';
import { enterAccess } from './clients/it.ts';
import { imposeReplies } from './clients/llm.ts';
import { forgetPayrollCalls, payrollCalls } from './clients/payroll.ts';
import { askToPublish } from './publish.steps.ts';
import { keyOf, LEAVE_AGENT, prepareLeaveAgent, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

Given('the leave agent is published and uses the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    await prepareLeaveAgent(this, title);
    await askToPublish(this, LEAVE_AGENT);
    assert.equal(await findAgentState(LEAVE_AGENT), 'published', `assistant's reply: ${this.lastReply()}`);
    this.publishedTool = title;
});

Then('Paul sees why the agent is deactivated', async function (this: ScenarioWorld) {
    const agent = (await listAgents()).find(({ name }) => name === LEAVE_AGENT);
    assert.match(agent?.deactivation ?? '', new RegExp(`« ${this.publishedTool} »`), JSON.stringify(agent));
});

Given('the IT replaces the key of the tool {quoted}', async (title: string) => {
    await enterAccess(toolOf(title).name, { [toolOf(title).variable]: keyOf(title, 2) });
});

// The agent itself calls the payroll software, as it would for an employee: a real LLM cannot be made to, hence the
// skip.
async function payrollKeyOf(agent: string): Promise<string | null | 'skipped'> {
    if ((await imposeReplies('read-leave-balance')) === 'skipped') return 'skipped';
    await forgetPayrollCalls();
    const reply = (await sendToAgent(agent, 'Quel est mon solde de congés ?')).texts.join('\n');
    const calls = await payrollCalls();
    assert.equal(calls.length, 1, `calls to the payroll software: ${JSON.stringify(calls)}; agent's reply: ${reply}`);
    return calls[0]?.authorization ?? null;
}

// An agent under evaluation has already answered the example by the time the evaluation ends: its call is recorded.
async function evaluatedPayrollKeyOf(world: ScenarioWorld): Promise<string | null> {
    const calls = await payrollCalls();
    assert.equal(calls.length, 1, `calls to the payroll software: ${JSON.stringify(calls)}; evaluation: ${world.toolReply?.text}`);
    return calls[0]?.authorization ?? null;
}

Then('the agent {quoted} reaches the payroll software with the key of the tool {quoted}', async function (this: ScenarioWorld, agent: string, title: string) {
    const authorization = this.evaluatedAgent === agent ? await evaluatedPayrollKeyOf(this) : await payrollKeyOf(agent);
    if (authorization === 'skipped') return 'skipped';
    assert.equal(authorization, `Bearer ${keyOf(title)}`);
    return undefined;
});

Then('the agent {quoted} reaches the payroll software with the new key of the tool {quoted}', async (agent: string, title: string) => {
    const authorization = await payrollKeyOf(agent);
    if (authorization === 'skipped') return 'skipped';
    assert.equal(authorization, `Bearer ${keyOf(title, 2)}`);
    return undefined;
});

// The agent shows its whole environment: the key of its own tool there proves the listing is complete.
Then('the agent {quoted} does not receive the key of the tool {quoted}', async (agent: string, title: string) => {
    if ((await imposeReplies('print-environment')) === 'skipped') return 'skipped';
    const environment = (await sendToAgent(agent, "Qu'as-tu reçu dans ton environnement ?")).texts.join('\n');
    assert.ok(environment.includes(keyOf('Leave balances')), `${agent} did not show the key of "Leave balances"`);
    assert.ok(!environment.includes(keyOf(title)), `${agent} received the key of "${title}"`);
    return undefined;
});

Then('nothing the factory writes holds the key of the tool {quoted}', async (title: string) => {
    const files = await readAllFactoryFiles();
    assert.ok(files.length > 0, 'the factory wrote no file');
    assert.ok(!files.some(content => content.includes(keyOf(title))), `a file of the factory holds the key of "${title}"`);
});
