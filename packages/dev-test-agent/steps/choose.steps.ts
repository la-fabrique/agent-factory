import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listOfferedAgents } from './clients/agent-registry.ts';
import { expectReplies } from './clients/llm.ts';
import { askToPublish, publishReadyAgent } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

// Marie is in human resources, Jean in IT: the realm's username of each is their name in lower case.
const usernameOf = (person: string): string => person.toLowerCase();

When('Paul asks the assistant who can use the agent', async function (this: ScenarioWorld) {
    await expectReplies('list-agent-groups');
    this.openConversation();
    await this.paulWrites("Qui pourra utiliser l'agent support-rh ?");
});

Then('the assistant offers the groups {quoted}, {quoted} and {quoted}', function (this: ScenarioWorld, first: string, second: string, third: string) {
    const missing = [first, second, third].filter(group => !this.lastReply().includes(group));
    assert.deepEqual(missing, [], `assistant's reply: ${this.lastReply()}`);
});

When('Paul asks the assistant to publish the agent for the {quoted} group', async function (this: ScenarioWorld, group: string) {
    await askToPublish(this, 'support-rh', [group]);
});

When('Paul asks the assistant to publish the agent for the {quoted} and {quoted} groups', async function (this: ScenarioWorld, first: string, second: string) {
    await askToPublish(this, 'support-rh', [first, second]);
});

When('Paul asks the assistant to publish the agent for everyone', async function (this: ScenarioWorld) {
    await askToPublish(this, 'support-rh');
});

Given('the HR support agent is published for the {quoted} group', async function (this: ScenarioWorld, group: string) {
    await publishReadyAgent(this, 'support-rh', [group]);
});

Then('the chat offers the agent {quoted} to {word}', async (agent: string, person: string) => {
    const offered = await listOfferedAgents(usernameOf(person));
    assert.ok(offered.includes(agent), `agents offered to ${person}: ${offered}`);
});

Then('the chat does not offer the agent {quoted} to {word}', async (agent: string, person: string) => {
    const offered = await listOfferedAgents(usernameOf(person));
    assert.ok(!offered.includes(agent), `agents offered to ${person}: ${offered}`);
});
