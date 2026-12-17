import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { keptFoldersOf, openExamples, readExamples } from './clients/evaluator.ts';
import { startAgent } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

Given('the assistant has started the agent {quoted} for Julie', async (agent: string) => {
    const reply = await startAgent(agent, 'julie');
    assert.equal(reply.content.status, 'started', reply.text);
});

When('Julie opens the agent {quoted} in the evaluator', async function (this: ScenarioWorld, agent: string) {
    this.agentExamples = await readExamples(agent, 'julie');
});

// Each read of an agent from the factory is when the evaluator learns that the factory no longer knows it.
When('the evaluator reads the agent {quoted} from the factory', async function (this: ScenarioWorld, agent: string) {
    this.agentExamples = await openExamples(agent);
});

Then('the evaluator shows the result of the {int} examples of the agent {quoted}', async (count: number, agent: string) => {
    const { examples, evaluated } = await readExamples(agent);
    assert.ok(evaluated && examples.length === count && examples.every(example => example.result !== undefined), JSON.stringify(examples));
});

Then('the evaluator shows no example of the agent {quoted}', function (this: ScenarioWorld, _agent: string) {
    assert.deepEqual(this.agentExamples?.examples, []);
});

Then('the evaluator shows that the evaluation of the agent {quoted} is out of date', async (agent: string) => {
    assert.equal((await readExamples(agent)).outOfDate, true);
});

Then("the evaluator keeps no example of Paul's agent {quoted}", async (agent: string) => {
    assert.equal(await keptFoldersOf(agent), 0);
});
