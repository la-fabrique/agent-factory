import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { requestedDeployments, servedDeployment } from './clients/agent-deployer.ts';
import { findAgentState, listAgents } from './clients/factory.ts';
import { readAllTheFactoryKeeps } from './clients/factory-database.ts';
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

Then('the factory names only the tool {quoted} to the deployer for the agent {quoted}', async (title: string, agent: string) => {
    assert.deepEqual((await servedDeployment(agent)).tools, [toolOf(title).name]);
});

Then('nothing the factory writes or sends to the deployer holds the key of the tool {quoted}', async (title: string) => {
    const kept = await readAllTheFactoryKeeps();
    assert.ok(kept.length > 0, 'the factory kept nothing');
    const requests = await requestedDeployments(LEAVE_AGENT);
    assert.ok(requests.length > 0, 'the factory asked the deployer for nothing');
    for (const content of [...kept, JSON.stringify(requests)]) assert.ok(!content.includes(keyOf(title)), `the factory holds the key of "${title}"`);
});
