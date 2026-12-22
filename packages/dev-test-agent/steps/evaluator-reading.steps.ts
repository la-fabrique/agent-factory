import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { readWorkspaceFile } from './clients/factory.ts';
import { type AgentReading, lookForFileAsEvaluator, readAgentAsEvaluator } from './clients/factory-evaluation.ts';
import { assertHoldsNoAccess, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

function readingOf(world: ScenarioWorld): Extract<AgentReading, { status: 'read' }> {
    const reading = world.agentReading;
    assert.ok(reading?.status === 'read', `agent read: ${reading?.status}`);
    return reading;
}

When('the evaluator reads the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    this.agentReading = await readAgentAsEvaluator(agent);
    this.evaluatorAnswer = this.agentReading.status;
});

When('the evaluator reads the file {quoted} of the agent {quoted} in the factory', async function (this: ScenarioWorld, path: string, agent: string) {
    this.evaluatorAnswer = await lookForFileAsEvaluator(agent, path);
});

Then('the evaluator gets the file {quoted} of the agent {quoted}', async function (this: ScenarioWorld, path: string, agent: string) {
    assert.equal(readingOf(this).files.get(path), await readWorkspaceFile(agent, path));
});

Then('the evaluator sees that the agent {quoted} uses no tool', function (this: ScenarioWorld, _agent: string) {
    assert.deepEqual(readingOf(this).tools, []);
});

Then('the evaluator gets what the tool {quoted} does, without its access', function (this: ScenarioWorld, title: string) {
    const { tools, rawTools } = readingOf(this);
    const { name, description } = toolOf(title);
    assert.deepEqual(tools, [{ name, title, description }]);
    assertHoldsNoAccess(rawTools, title);
});

Then('the evaluator is told that the agent has no such file', function (this: ScenarioWorld) {
    assert.equal(this.evaluatorAnswer, 'missing');
});

Then('the evaluator tells the agent {quoted} apart from the deleted one', function (this: ScenarioWorld, agent: string) {
    const deletedUid = this.deletedUids.get(agent);
    assert.ok(deletedUid !== undefined, `no uid known for the deleted agent "${agent}"`);
    const uids = new Set(readingOf(this).uids);
    assert.equal(uids.size, 1, `uids read: ${[...uids]}`);
    assert.ok(!uids.has(deletedUid), 'the new agent has the uid of the deleted one');
});
