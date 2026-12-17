import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { listAgents, listMcpServersInFactory, listToDo, listToolRequests, type RequestedTool, STATE_LABELS } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

// A refused tool will never come and a validated one is a validated MCP server: neither is still requested.
const STILL_REQUESTED: RequestedTool['state'][] = ['requested', 'being-built'];

When('Paul opens the home page of the factory', async function (this: ScenarioWorld) {
    const [toDo, servers, requests] = await Promise.all([listToDo(this.factory), listMcpServersInFactory(this.factory), listToolRequests()]);
    assert.ok('servers' in servers, `MCP servers: ${JSON.stringify(servers)}`);
    this.home = {
        toDo,
        validatedTools: servers.servers.length,
        requestedTools: requests.filter(tool => STILL_REQUESTED.includes(tool.state)).map(tool => tool.name)
    };
});

function toDoOf(world: ScenarioWorld, agent: string) {
    assert.ok(world.home !== undefined, 'Paul has not opened the home page');
    return world.home.toDo.find(item => item.agent === agent);
}

Then('the home page asks Paul to change the agent {quoted}, blocked by the refused tool {quoted}', function (this: ScenarioWorld, agent: string, tool: string) {
    const item = toDoOf(this, agent);
    assert.ok(item?.action === 'change' && item.tools?.includes(tool), `to-do: ${JSON.stringify(this.home?.toDo)}`);
});

Then('the home page tells Paul that the agent {quoted} waits for the tool {quoted}', function (this: ScenarioWorld, agent: string, tool: string) {
    const item = toDoOf(this, agent);
    assert.ok(item?.action === 'follow' && item.tools?.includes(tool), `to-do: ${JSON.stringify(this.home?.toDo)}`);
});

Then('the home page asks Paul to check the agent {quoted} on its examples', function (this: ScenarioWorld, agent: string) {
    assert.equal(toDoOf(this, agent)?.action, 'check', `to-do: ${JSON.stringify(this.home?.toDo)}`);
});

Then('the home page asks nothing about the agent {quoted}', function (this: ScenarioWorld, agent: string) {
    assert.equal(toDoOf(this, agent), undefined, `to-do: ${JSON.stringify(this.home?.toDo)}`);
});

When('Paul opens the agents in the state {quoted} from the home page', async function (this: ScenarioWorld, label: string) {
    const state = STATE_LABELS[label];
    assert.ok(state !== undefined, `unknown state: ${label}`);
    this.agents = await listAgents(state);
});

Then('the factory shows the agent {quoted} among them', function (this: ScenarioWorld, agent: string) {
    assert.ok(
        this.agents.some(listed => listed.name === agent),
        `agents: ${JSON.stringify(this.agents)}`
    );
});

Then('the factory does not show the agent {quoted} among them', function (this: ScenarioWorld, agent: string) {
    assert.ok(!this.agents.some(listed => listed.name === agent), `agents: ${JSON.stringify(this.agents)}`);
});

Then('the home page counts {int} validated tools', function (this: ScenarioWorld, count: number) {
    assert.equal(this.home?.validatedTools, count);
});

Then('the home page counts the tool {quoted} among the requested tools', function (this: ScenarioWorld, tool: string) {
    assert.ok(this.home?.requestedTools.includes(tool), `requested tools: ${JSON.stringify(this.home?.requestedTools)}`);
});

Then('the home page does not count the tool {quoted} among the requested tools', function (this: ScenarioWorld, tool: string) {
    assert.ok(!this.home?.requestedTools.includes(tool), `requested tools: ${JSON.stringify(this.home?.requestedTools)}`);
});
