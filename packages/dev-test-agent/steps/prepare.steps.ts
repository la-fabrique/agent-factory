import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { declareAgentReadyInFactory, findAgentState, listAgents, readWorkspaceFile, submitAgentDefinition } from './clients/factory.ts';
import { expectReplies } from './clients/llm.ts';
import { prepareReadyAgent, SUPPORT_RH_YAML } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

async function tellReady(world: ScenarioWorld, agent: string): Promise<void> {
    await expectReplies(`declare-ready-${agent}`);
    world.openConversation();
    await world.paulWrites(`L'agent ${agent} est prêt.`);
}

Given('the HR support agent is a draft', async () => {
    await submitAgentDefinition('support-rh', SUPPORT_RH_YAML);
});

Given('the agent {quoted} is a draft', async function (this: ScenarioWorld, agent: string) {
    if (this.stepRole === 'context') await submitAgentDefinition(agent, SUPPORT_RH_YAML);
    else assert.equal(await findAgentState(agent), 'draft');
});

Given('the agent {quoted} is ready', async function (this: ScenarioWorld, agent: string) {
    if (this.stepRole === 'context') await prepareReadyAgent(agent);
    else assert.equal(await findAgentState(agent), 'ready');
});

When('Paul tells the assistant that the agent is ready', async function (this: ScenarioWorld) {
    await tellReady(this, 'support-rh');
});

When('Paul tells the assistant that the agent {quoted} is ready', async function (this: ScenarioWorld, agent: string) {
    await tellReady(this, agent);
});

When('Paul declares the agent {quoted} ready in the factory', async function (this: ScenarioWorld, agent: string) {
    this.readyRefusal = await declareAgentReadyInFactory(this.factory, agent);
});

/** In a conversation of his own, Paul has the assistant submit a new definition of the HR support agent. */
export async function finishNewDefinition(world: ScenarioWorld): Promise<void> {
    await expectReplies('revise-support-rh');
    world.openConversation();
    await world.paulWrites("Modifie l'agent support-rh : il doit citer l'article du règlement.");
}

When('the assistant finishes a new definition of the HR support agent', async function (this: ScenarioWorld) {
    if (this.stepRole === 'outcome') {
        assert.notEqual(await readWorkspaceFile('support-rh', 'support-rh.yaml'), SUPPORT_RH_YAML);
        return;
    }
    await finishNewDefinition(this);
});

// A published agent stays published: what is not ready is its new version.
Then('the agent {quoted} is not ready', async (agent: string) => {
    const listed = (await listAgents()).find(candidate => candidate.name === agent);
    assert.ok(listed?.state !== 'ready' && listed?.newVersion !== 'ready', `agent: ${JSON.stringify(listed)}`);
});

// In the factory, the refusal is the reason it gives; in the chat, the assistant relays it.
Then('Paul sees why the agent is not ready', function (this: ScenarioWorld) {
    if (this.readyRefusal !== undefined) assert.match(this.readyRefusal, /\S/);
    else assert.match(this.lastReply(), /Agent non déclaré prêt : \S/);
});

Then('the agent {quoted} is not a draft', async (agent: string) => {
    assert.notEqual(await findAgentState(agent), 'draft');
});
