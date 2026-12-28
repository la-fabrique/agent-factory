import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { namesIn } from './check-the-build.steps.ts';
import { requestedDeployments, servedDeployment } from './clients/agent-deployer.ts';
import { readWorkspaceFile } from './clients/factory.ts';
import { readVersion } from './clients/factory-database.ts';
import { expectReplies } from './clients/llm.ts';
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

// What the deployer runs is a stored version, named by the factory: a new draft changes neither.
Then('the deployer still runs the previous version of the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    const { package: version } = await servedDeployment(agent);
    const definition = await readVersion(version, `${agent}.yaml`);
    assert.ok(definition.includes(PREVIOUS_INSTRUCTION) && !definition.includes(NEW_INSTRUCTION), definition);
    if (this.changedSkill !== undefined) assert.equal(await readVersion(version, this.changedSkill.path), this.changedSkill.previous);
    assert.equal((await requestedDeployments(agent)).length, 1, 'the factory asked for another version');
});

// Compared with what Paul declared ready rather than with a sentence: a real LLM words the change its own way.
Then('the deployer runs the new version of the agent {quoted}', async (agent: string) => {
    const served = await readVersion((await servedDeployment(agent)).package, `${agent}.yaml`);
    const [first] = await requestedDeployments(agent);
    assert.ok(first !== undefined, `the factory never asked for ${agent}`);
    assert.notEqual(served, await readVersion(first.package, `${agent}.yaml`), 'the deployer still runs the previous version');
    assert.equal(served, await readWorkspaceFile(agent, `${agent}.yaml`));
});
