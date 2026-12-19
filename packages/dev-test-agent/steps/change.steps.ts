import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { namesIn } from './check-the-build.steps.ts';
import { sendToAgent } from './clients/agent-registry.ts';
import { expectReplies, imposeReplies } from './clients/llm.ts';
import { finishNewDefinition } from './prepare.steps.ts';
import type { ScenarioWorld } from './world.ts';

const PREVIOUS_INSTRUCTION = "à partir du règlement de l'entreprise.";
const NEW_INSTRUCTION = "en citant l'article.";

async function askToChange(world: ScenarioWorld, agent: string): Promise<void> {
    await expectReplies(`change-${agent}`);
    world.changedAgent = agent;
    world.openConversation();
    await world.paulWrites(`Je veux modifier l'agent ${agent}.`);
}

When('Paul asks the assistant to change the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await askToChange(this, agent);
});

Given('Paul has asked the assistant to change the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await askToChange(this, agent);
});

// The agent's own name may come back in the reply: no other one is proposed.
Then('the assistant proposes no name for the agent', function (this: ScenarioWorld) {
    const proposed = namesIn(this.lastReply()).filter(name => name !== this.changedAgent);
    assert.deepEqual(proposed, [], this.lastReply());
});

Then('the assistant tells Paul that the factory has no agent {quoted}', function (this: ScenarioWorld, agent: string) {
    assert.ok(this.lastReply().includes(`la factory n'a pas d'agent « ${agent} »`), this.lastReply());
});

Given('the assistant has finished a new definition of the HR support agent', async function (this: ScenarioWorld) {
    await finishNewDefinition(this);
});

// The agent recites the instruction it runs with: a real LLM cannot be made to, hence the skip.
async function instructionOf(agent: string): Promise<string | 'skipped'> {
    if ((await imposeReplies('recite-instruction')) === 'skipped') return 'skipped';
    return (await sendToAgent(agent, 'Quelles sont tes consignes ?')).texts.join('\n');
}

// The definition it would start again from, after a crash or a restart of the host, is the one it read.
async function mountedDefinitionOf(agent: string): Promise<string | 'skipped'> {
    if ((await imposeReplies(`read-definition-${agent}`)) === 'skipped') return 'skipped';
    return (await sendToAgent(agent, 'Montre-moi ta définition.')).texts.join('\n');
}

// Both what it runs and what it would start again from: a new draft reaches neither.
Then('the published agent {quoted} replies with its previous definition', async (agent: string) => {
    const instruction = await instructionOf(agent);
    const mounted = await mountedDefinitionOf(agent);
    if (instruction === 'skipped' || mounted === 'skipped') return 'skipped';
    for (const definition of [instruction, mounted]) {
        assert.ok(definition.includes(PREVIOUS_INSTRUCTION) && !definition.includes(NEW_INSTRUCTION), definition);
    }
    return undefined;
});

Then('the published agent {quoted} replies with its new definition', async (agent: string) => {
    const instruction = await instructionOf(agent);
    if (instruction === 'skipped') return 'skipped';
    assert.ok(instruction.includes(NEW_INSTRUCTION), instruction);
    return undefined;
});
