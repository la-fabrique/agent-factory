import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { validateMcpServer } from './clients/agent-registry.ts';
import { changeToolRequest, listAgents, listToolRequests, openToolRequest, requestTool } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

const TOOL_STATES: Record<string, string> = { Requested: 'requested', 'Being built': 'being-built', Refused: 'refused', Validated: 'validated' };

const request = (tool: string, agent: string): Promise<void> => requestTool(tool, agent, `Ce dont l'agent ${agent} a besoin`);

// A Given sets up the request; as a When, it is the assistant recording it once Paul agrees.
Given('the tool {quoted} is requested for the agent {quoted}', async (tool: string, agent: string) => {
    await request(tool, agent);
});

Given('the tool {quoted} is being built for the agent {quoted}', async (tool: string, agent: string) => {
    await request(tool, agent);
    await changeToolRequest(tool, { state: 'being-built' });
});

Given('the tool {quoted} is refused for the agent {quoted}', async (tool: string, agent: string) => {
    await request(tool, agent);
    await changeToolRequest(tool, { state: 'refused' });
});

// Requested for the HR support agent, the one the scenarios prepare.
Given('the requested tool {quoted} is validated', async (tool: string) => {
    await request(tool, 'support-rh');
    await validateMcpServer(tool);
});

When(/^someone marks the requested tool "([^"]+)" as (being built|refused) in the factory$/, async (tool: string, label: string) => {
    await changeToolRequest(tool, { state: label === 'refused' ? 'refused' : 'being-built' });
});

When('someone requests the refused tool {quoted} again in the factory', async (tool: string) => {
    await changeToolRequest(tool, { state: 'requested' });
});

When('the company validates the MCP server {quoted}', async (tool: string) => {
    await validateMcpServer(tool);
});

When('Paul opens the requested tool {quoted} in the factory', async function (this: ScenarioWorld, tool: string) {
    this.openedTool = await openToolRequest(tool);
});

When('Paul changes the description of the requested tool {quoted} to {quoted}', async (tool: string, description: string) => {
    await changeToolRequest(tool, { description });
});

// The tool's page: a validated tool leaves the list of requests, which no longer knows it was requested.
Then('the factory shows the requested tool {quoted} in the state {quoted}', async (tool: string, label: string) => {
    const state = TOOL_STATES[label];
    assert.ok(state !== undefined, `unknown state: ${label}`);
    assert.equal((await openToolRequest(tool)).tool.state, state);
});

Then('the factory shows that the agent {quoted} needs the requested tool {quoted}', async (agent: string, tool: string) => {
    const tools = await listToolRequests();
    assert.ok(tools.find(listed => listed.name === tool)?.neededBy.includes(agent), `requested tools: ${JSON.stringify(tools)}`);
});

Then('the factory shows no requested tool', async () => {
    assert.deepEqual(await listToolRequests(), []);
});

Then('the description of the requested tool {quoted} mentions {quoted}', async (tool: string, text: string) => {
    const { description } = (await openToolRequest(tool)).tool;
    assert.ok(description.includes(text), `description: ${description}`);
});

Then('the factory does not offer to mark {quoted} as validated', function (this: ScenarioWorld, tool: string) {
    assert.equal(this.openedTool?.tool.name, tool);
    assert.ok(!this.openedTool.offers.states.includes('validated'), `offers: ${JSON.stringify(this.openedTool.offers)}`);
});

Then('the factory does not offer to request {quoted} again', function (this: ScenarioWorld, tool: string) {
    assert.equal(this.openedTool?.tool.name, tool);
    assert.ok(!this.openedTool.offers.states.includes('requested'), `offers: ${JSON.stringify(this.openedTool.offers)}`);
});

Then('the factory does not offer to change the description of {quoted}', function (this: ScenarioWorld, tool: string) {
    assert.equal(this.openedTool?.tool.name, tool);
    assert.equal(this.openedTool.offers.description, false);
});

async function agentNamed(name: string) {
    const agents = await listAgents();
    const agent = agents.find(listed => listed.name === name);
    assert.ok(agent !== undefined, `agents: ${JSON.stringify(agents)}`);
    return agent;
}

Then('the factory shows that the agent {quoted} waits for the tool {quoted}', async (agent: string, tool: string) => {
    assert.ok((await agentNamed(agent)).waitsFor.includes(tool));
});

Then('the factory shows that the agent {quoted} waits for no tool', async (agent: string) => {
    assert.deepEqual((await agentNamed(agent)).waitsFor, []);
});

Then('the factory shows that the agent {quoted} is blocked by the refused tool {quoted}', async (agent: string, tool: string) => {
    assert.ok((await agentNamed(agent)).blockedBy.includes(tool));
});

Then('the factory shows that the agent {quoted} is not blocked', async (agent: string) => {
    assert.deepEqual((await agentNamed(agent)).blockedBy, []);
});
