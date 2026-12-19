import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { type EvaluatedExample, listAgents, readEvaluation } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

async function exampleOf(world: ScenarioWorld, agent: string, question: string): Promise<EvaluatedExample> {
    world.evaluation ??= await readEvaluation(agent);
    const example = world.evaluation.examples.find(shown => shown.question === question);
    assert.ok(example !== undefined, `examples: ${JSON.stringify(world.evaluation.examples)}`);
    return example;
}

When('Paul opens the evaluation of the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    this.evaluation = await readEvaluation(agent);
});

Then('the factory shows that the example {quoted} passes', async function (this: ScenarioWorld, question: string) {
    assert.equal((await exampleOf(this, 'support-rh', question)).result?.passed, true);
});

Then('the factory shows that the example {quoted} fails', async function (this: ScenarioWorld, question: string) {
    assert.equal((await exampleOf(this, 'support-rh', question)).result?.passed, false);
});

Then('Paul sees why the example {quoted} fails', async function (this: ScenarioWorld, question: string) {
    assert.match((await exampleOf(this, 'support-rh', question)).result?.reason ?? '', /\S/);
});

Then(
    'the factory shows that {int} of the {int} examples of the agent {quoted} pass',
    async function (this: ScenarioWorld, passed: number, total: number, agent: string) {
        this.agents = await listAgents();
        const evaluation = this.agents.find(listed => listed.name === agent)?.evaluation;
        assert.deepEqual({ passed: evaluation?.passed, total: evaluation?.total }, { passed, total });
    }
);

Then('the factory shows that the evaluation of the agent {quoted} is out of date', async (agent: string) => {
    assert.equal((await readEvaluation(agent)).outOfDate, true);
});
