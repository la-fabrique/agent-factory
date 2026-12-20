import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { isPublishedAgentRunning, listOfferedAgents, sendToAgent } from './clients/agent-registry.ts';
import { declareAgentReady, findAgentState, publishAgentIn, submitAgentDefinition } from './clients/factory.ts';
import { expectReplies, imposeReplies } from './clients/llm.ts';
import { llmKeysOf } from './clients/llm-key-registry.ts';
import type { ScenarioWorld } from './world.ts';

// The definition the assistant obtains in "Describe an agent", accepted by the same factory-api tool. Its shell is what
// a published agent could read another agent's definition with.
export const SUPPORT_RH_YAML = `agents:
  root:
    model: haiku
    description: Répond aux salariés sur les congés
    instruction: |
      Tu réponds aux questions des salariés sur les congés, à partir du règlement de l'entreprise.
    toolsets:
      - type: shell
      - type: mcp
        allow_private_ips: true
        remote:
          url: http://rh-documents.dev.internal/mcp
          transport_type: streamable
models:
  haiku:
    provider: anthropic
    model: claude-haiku-5-5
`;

// What the assistant writes when Paul changes the HR support agent: it must cite the article of the regulation.
export const REVISED_SUPPORT_RH_YAML = SUPPORT_RH_YAML.replace("règlement de l'entreprise.", "règlement de l'entreprise, en citant l'article.");

/** Without groups, Paul publishes the agent for everyone. */
export async function askToPublish(world: ScenarioWorld, agent: string, groups: string[] = []): Promise<void> {
    // The assistant only reaches the platform's factory: the test factories get the tool call directly.
    if (world.factory !== 'with-chat') {
        world.openConversation();
        world.receivesReply(await publishAgentIn(world.factory, agent, groups));
        return;
    }
    await expectReplies(groups.length > 0 ? `publish-${agent}-for-${groups.join('-and-')}` : `publish-${agent}`);
    world.openConversation();
    await world.paulWrites(groups.length > 0 ? `Publie l'agent ${agent} pour ${groups.join(' et ')}.` : `Publie l'agent ${agent}.`);
}

// A valid definition, then Paul's word: the tools the assistant calls, called directly.
export async function prepareReadyAgent(agent: string): Promise<void> {
    await submitAgentDefinition(agent, SUPPORT_RH_YAML);
    await declareAgentReady(agent);
}

Given('the HR support agent is ready', async () => {
    await prepareReadyAgent('support-rh');
});

// Only factory-api writes the definitions, and no step submits one under that name.
Given('no definition of the agent {quoted} has been accepted', (_agent: string) => undefined);

export async function publishReadyAgent(world: ScenarioWorld, agent: string, groups: string[] = []): Promise<void> {
    await prepareReadyAgent(agent);
    await askToPublish(world, agent, groups);
    assert.equal(await findAgentState(agent), 'published', `assistant's reply: ${world.lastReply()}`);
    // The opposite check, "no agent runs", only holds if this one can see a running agent.
    assert.ok(await isPublishedAgentRunning(agent), 'the published agent does not respond on the platform');
    // Each start of the agent draws a new LLM key: the same keys later tell that it was not restarted.
    world.llmKeysAtPublication.set(
        agent,
        (await llmKeysOf(agent)).map(key => key.id)
    );
}

Given('the HR support agent is published', async function (this: ScenarioWorld) {
    await publishReadyAgent(this, 'support-rh');
});

Given('the agent {quoted} is published', async function (this: ScenarioWorld, agent: string) {
    await publishReadyAgent(this, agent);
});

When('Paul asks the assistant to publish the agent', async function (this: ScenarioWorld) {
    await askToPublish(this, this.readyAgent);
});

When('Paul asks the assistant to publish the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await askToPublish(this, agent);
});

When('someone writes {quoted} to the agent {quoted}', async function (this: ScenarioWorld, text: string, agent: string) {
    await expectReplies('chat-replies');
    this.agentReplies = (await sendToAgent(agent, text)).texts;
});

Then('the assistant tells Paul that the agent {quoted} is published', async function (this: ScenarioWorld, agent: string) {
    assert.equal(await findAgentState(agent), 'published');
    assert.ok(this.lastReply().includes(agent), `"${agent}" missing from the assistant's reply: ${this.lastReply()}`);
});

// The assistant's own name stays published by the registry: the factory's refusal, relayed to Paul, is what tells.
Then('the agent is not published', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), /Agent non publié/);
});

Then('Paul sees why the agent is not published', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), /Agent non publié : \S/);
});

Then('the chat offers the agent {quoted}', async (agent: string) => {
    assert.ok((await listOfferedAgents()).includes(agent), `offered agents: ${await listOfferedAgents()}`);
});

Then('the chat offers the agent {quoted} only once', async (agent: string) => {
    const offered = await listOfferedAgents();
    assert.equal(offered.filter(name => name === agent).length, 1, `offered agents: ${offered}`);
});

Then('the chat does not offer the agent {quoted}', async (agent: string) => {
    assert.ok(!(await listOfferedAgents()).includes(agent));
});

Then('the agent {quoted} replies to them', function (this: ScenarioWorld, _agent: string) {
    assert.ok(this.agentReplies.length > 0, 'no reply from the agent');
});

Then('the assistant still replies in the chat', async () => {
    await expectReplies('chat-replies');
    assert.ok((await sendToAgent('factory-builder-agent', 'Bonjour')).texts.length > 0, 'no reply from the assistant');
});

// The agent itself lists, hidden entries included, what it can read: a mounted volume would show the other agents'
// folders and the ready marks. A real LLM cannot be made to run that command, hence the skip.
Then('the agent {quoted} only sees its own definition', async (agent: string) => {
    if ((await imposeReplies('list-definitions')) === 'skipped') return 'skipped';
    const listing = (await sendToAgent(agent, 'Que vois-tu dans /definitions ?')).texts.join('\n');
    assert.deepEqual(listing.match(/[\w.-]+\.yaml/g), [`${agent}.yaml`], `content of /definitions seen by ${agent}: ${listing}`);
    assert.doesNotMatch(listing, /\.ready/, `content of /definitions seen by ${agent}: ${listing}`);
    return undefined;
});

Then('no agent {quoted} runs on the platform', async (agent: string) => {
    assert.equal(await isPublishedAgentRunning(agent), false);
});
