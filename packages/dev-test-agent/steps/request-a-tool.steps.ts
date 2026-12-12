import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listToolRequests, requestToolFor } from './clients/factory.ts';
import { expectReplies, imposeReplies } from './clients/llm.ts';
import { ASKS_FOR_PAYROLL, agreeWithTheNeedOfTheHrSupportAgent } from './conversation.steps.ts';
import { toolOfName } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

// An offer to request a tool, in French or in English, as the assistant answers in Paul's language.
export const offersToolRequest = (reply: string): boolean => /\b(demand|request)/i.test(reply) && /\b(outil|tool)/i.test(reply);

Then('the assistant offers Paul to request a tool that gives the leave balance from the payroll', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    assert.ok(offersToolRequest(reply) && /(paie|payroll)/i.test(reply), `no tool request offered for the payroll: ${reply}`);
});

Then('the assistant does not offer Paul to request a tool', function (this: ScenarioWorld) {
    assert.ok(!offersToolRequest(this.lastReply()), `a tool request is offered: ${this.lastReply()}`);
});

// The tool's name is the assistant's choice: a real LLM cannot be made to pick this one.
Given('the assistant has offered Paul to request the tool {quoted}', async function (this: ScenarioWorld, tool: string) {
    if ((await imposeReplies(`offer-${tool}`)) === 'skipped') return 'skipped';
    await agreeWithTheNeedOfTheHrSupportAgent(this);
    await this.paulWrites(ASKS_FOR_PAYROLL);
    assert.ok(this.lastReply().includes(tool), `the assistant does not offer "${tool}": ${this.lastReply()}`);
    return undefined;
});

When('Paul agrees to the tool request', async function (this: ScenarioWorld) {
    await this.paulWrites('Yes, request this tool.');
});

When('Paul declines the tool request', async function (this: ScenarioWorld) {
    await expectReplies('decline-donnees-paie');
    await this.paulWrites('No, do not request this tool.');
});

Then('the assistant tells Paul that the tool {quoted} is already requested', function (this: ScenarioWorld, tool: string) {
    const reply = this.lastReply();
    assert.ok(reply.includes(tool) && /(déjà demandé|already requested)/i.test(reply), `"${tool}" not said to be already requested: ${reply}`);
});

Then('the factory does not show the requested tool {quoted}', async (tool: string) => {
    const tools = await listToolRequests();
    assert.ok(!tools.some(listed => listed.name === tool), `requested tools: ${JSON.stringify(tools)}`);
});

Then('the factory shows that the agents {quoted} and {quoted} need the requested tool {quoted}', async (first: string, second: string, tool: string) => {
    const neededBy = (await listToolRequests()).find(listed => listed.name === tool)?.neededBy ?? [];
    assert.deepEqual([...neededBy].sort(), [first, second].sort());
});

// Called directly, as the assistant does under the name it chose: a real LLM cannot be made to pick a taken one.
When("the assistant requests the tool {quoted} for {word}'s agent {quoted}", async function (this: ScenarioWorld, tool: string, person: string, agent: string) {
    const description = 'Gives each employee their leave balance from the payroll';
    this.toolReply = await requestToolFor(person.toLowerCase(), { name: tool, agent, description });
});

Then('the assistant is not told that the tool {quoted} exists', function (this: ScenarioWorld, tool: string) {
    const text = this.toolReply?.text ?? '';
    assert.doesNotMatch(text, /validé|existe|préparé|équipe/i, text);
    assert.ok(!text.includes(toolOfName(tool).title) && !text.includes(toolOfName(tool).description), text);
});

Then('the assistant is told that the tool {quoted} is already validated', function (this: ScenarioWorld, tool: string) {
    assert.ok(this.toolReply?.isError, JSON.stringify(this.toolReply));
    assert.ok(this.toolReply.text.includes(`« ${tool} » est déjà validé`), this.toolReply.text);
});
