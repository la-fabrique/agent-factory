import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listOfferedAgents } from './clients/agent-registry.ts';
import { chatLinkTo, chatUrl } from './clients/chat.ts';
import { isRefusedTheAgents, listAgents, listMcpServersInFactory, readSettings, STATE_LABELS, submitAgentDefinition } from './clients/factory.ts';
import { REVISED_SUPPORT_RH_YAML } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

When('Paul browses the agents in the factory', async function (this: ScenarioWorld) {
    this.agents = await listAgents();
});

// What the factory shows now, whether Paul browsed the agents before or not.
Then('the factory shows the agent {quoted} in the state {quoted}', async function (this: ScenarioWorld, agent: string, label: string) {
    const state = STATE_LABELS[label];
    assert.ok(state !== undefined, `unknown state: ${label}`);
    this.agents = await listAgents();
    assert.equal(this.agents.find(listed => listed.name === agent)?.state, state, `agents: ${JSON.stringify(this.agents)}`);
});

// The assistant's tool, called directly: the new definition is accepted as it would be in a conversation.
Given('the published agent {quoted} has a new version that is a draft', async (agent: string) => {
    await submitAgentDefinition(agent, REVISED_SUPPORT_RH_YAML);
});

Then('the factory shows that the agent {quoted} has a new version {quoted}', async function (this: ScenarioWorld, agent: string, label: string) {
    const state = STATE_LABELS[label];
    assert.ok(state === 'draft' || state === 'ready', `not a version state: ${label}`);
    this.agents = await listAgents();
    assert.equal(this.agents.find(listed => listed.name === agent)?.newVersion, state, `agents: ${JSON.stringify(this.agents)}`);
});

Then('the factory shows that the agent {quoted} has no new version', async function (this: ScenarioWorld, agent: string) {
    this.agents = await listAgents();
    const listed = this.agents.find(candidate => candidate.name === agent);
    assert.ok(listed !== undefined && listed.newVersion === undefined, `agents: ${JSON.stringify(this.agents)}`);
});

Then('the factory does not show the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    this.agents = await listAgents();
    assert.ok(!this.agents.some(listed => listed.name === agent), `agents: ${JSON.stringify(this.agents)}`);
});

When('Paul opens the agent {quoted} from the factory', async function (this: ScenarioWorld, agent: string) {
    this.openedLink = (await listAgents()).find(listed => listed.name === agent)?.chatLink;
});

// The chat opens a new conversation with the agent its link names, provided the chat offers it.
Then('the chat opens a new conversation with the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    assert.equal(this.openedLink, chatLinkTo(agent));
    assert.ok((await listOfferedAgents()).includes(agent), `offered agents: ${await listOfferedAgents()}`);
});

When('Paul browses the MCP servers in the factory', async function (this: ScenarioWorld) {
    this.mcpServers = await listMcpServersInFactory(this.factory);
});

Then('the factory shows the MCP servers {quoted} and {quoted}', function (this: ScenarioWorld, first: string, second: string) {
    assert.ok(this.mcpServers !== undefined && 'servers' in this.mcpServers, `MCP servers: ${JSON.stringify(this.mcpServers)}`);
    assert.deepEqual(this.mcpServers.servers.map(server => server.name).sort(), [first, second].sort());
});

Given('the agent registry does not respond', function (this: ScenarioWorld) {
    this.factory = 'without-registry';
});

Then('Paul sees that the list of MCP servers is unavailable', function (this: ScenarioWorld) {
    assert.ok(
        this.mcpServers !== undefined && 'unavailable' in this.mcpServers && this.mcpServers.unavailable !== '',
        `MCP servers: ${JSON.stringify(this.mcpServers)}`
    );
});

Given('no chat is configured for the factory', function (this: ScenarioWorld) {
    this.factory = 'without-chat';
});

Given('Paul is signed in to the factory', async function (this: ScenarioWorld) {
    this.settings = await readSettings(this.factory);
});

When('Paul opens the chat from the factory', function (this: ScenarioWorld) {
    this.openedLink = this.settings?.chatUrl;
});

Then("Paul arrives in the company's chat", function (this: ScenarioWorld) {
    assert.equal(this.openedLink, chatUrl);
});

Then('the factory does not offer to open the chat', function (this: ScenarioWorld) {
    assert.equal(this.settings?.chatUrl, undefined);
});

// factory-ui builds this link from the chat's address: the assistant is named in it like any agent.
When('Paul chooses to describe a new agent from the factory', function (this: ScenarioWorld) {
    const chat = this.settings?.chatUrl;
    this.openedLink = chat === undefined ? undefined : chatLinkTo('factory-builder-agent', chat);
});

Then('the factory does not offer to describe a new agent', function (this: ScenarioWorld) {
    assert.equal(this.settings?.chatUrl, undefined);
});

Given('the company gives the factory no other app', function (this: ScenarioWorld) {
    // The factory variants of the test stack are given no list; this one still leads to the chat.
    this.factory = 'without-evaluator';
});

When('Alice is signed in to the factory', async function (this: ScenarioWorld) {
    this.settings = await readSettings(this.factory, 'alice');
});

When('Jean is signed in to the factory', async function (this: ScenarioWorld) {
    this.settings = await readSettings(this.factory, 'jean');
});

Then('the factory keeps the pages of the agent creators from Jean', async () => {
    assert.ok(await isRefusedTheAgents('jean'), 'the factory shows Jean the agents');
});

When('Paul opens the app {quoted} from the factory', function (this: ScenarioWorld, app: string) {
    this.openedLink = offeredApp(this, app)?.url;
});

Then('Paul arrives in the app {quoted}', function (this: ScenarioWorld, app: string) {
    assert.equal(this.openedLink, COMPANY_APPS[app]);
});

Then('the factory offers to open the app {quoted}', function (this: ScenarioWorld, app: string) {
    assert.equal(offeredApp(this, app)?.url, COMPANY_APPS[app]);
});

Then('the factory does not offer to open the app {quoted}', function (this: ScenarioWorld, app: string) {
    assert.ok(this.settings !== undefined, 'nobody is signed in to the factory');
    assert.equal(offeredApp(this, app), undefined);
});

Then('the factory offers to open no other app', function (this: ScenarioWorld) {
    assert.deepEqual(this.settings?.appLinks, []);
});

// The list the test stack gives the factory (factory-app-links in compose.test.yml).
const COMPANY_APPS: Record<string, string> = { Intranet: 'http://intranet.example.com/', 'Agent monitoring': 'http://monitoring.example.com/' };

const offeredApp = ({ settings }: ScenarioWorld, app: string) => settings?.appLinks.find(({ label }) => label.fallback === app);
