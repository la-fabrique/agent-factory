import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listAgents, readSettings, readWorkspaceFile } from './clients/factory.ts';
import {
    askAgentToEvaluate,
    digestOf,
    type EvaluationResult,
    type ExampleResult,
    giveEvaluationResult,
    giveEvaluationResultWithoutEvaluator
} from './clients/factory-evaluation.ts';
import { enterAccess, prepareCompanyTool } from './clients/it.ts';
import { draftLeaveAgent, keyOf, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

const RESULT = /^(\d+) of (\d+) examples pass$/;

async function uidOf(agent: string): Promise<string> {
    const uid = (await listAgents()).find(listed => listed.name === agent)?.uid;
    assert.ok(uid !== undefined, `no uid for ${agent}`);
    return uid;
}

/** The result an evaluator gives for the agent's last definition. */
async function resultFor(agent: string, examples: ExampleResult[]): Promise<EvaluationResult> {
    const definition = await readWorkspaceFile(agent, `${agent}.yaml`);
    return { uid: await uidOf(agent), definitionDigest: digestOf(definition), examples };
}

/** "4 of 5 examples pass", as an evaluator gives it for the agent's definition: one result per example. */
async function resultOf(text: string, agent: string): Promise<EvaluationResult> {
    const [, passed = '', total = ''] = RESULT.exec(text) ?? [];
    assert.ok(total !== '', `not a result: ${text}`);
    const examples = Array.from({ length: Number(total) }, (_, index) => ({
        question: `Question ${index + 1}`,
        expected: `Answer ${index + 1}`,
        passed: index < Number(passed),
        ...(index < Number(passed) ? {} : { reason: `The answer does not say "Answer ${index + 1}"` })
    }));
    return resultFor(agent, examples);
}

async function giveResult(text: string, agent: string): Promise<void> {
    await giveEvaluationResult(agent, await resultOf(text, agent));
}

Given('the company has installed no evaluator', function (this: ScenarioWorld) {
    this.factory = 'without-evaluator';
});

Given('the evaluator gave the result {quoted} for the last definition of the agent {quoted}', async (text: string, agent: string) => {
    await giveResult(text, agent);
});

Given(
    'the evaluator gave the result where {quoted} passes and {quoted} fails for the agent {quoted}',
    async (passing: string, failing: string, agent: string) => {
        const examples = [
            { question: passing, expected: '25 days', passed: true },
            { question: failing, expected: '10 days', passed: false, reason: 'The answer does not say "10 days"' }
        ];
        await giveEvaluationResult(agent, await resultFor(agent, examples));
    }
);

When('the evaluator tells the factory that an example of the agent {quoted} changed', async (agent: string) => {
    await giveEvaluationResult(agent, { ...(await resultOf('5 of 5 examples pass', agent)), outOfDate: true });
});

// To the factory the scenario uses: one without an evaluator may refuse it.
When(
    'the evaluator gives the result {quoted} for the last definition of the agent {quoted}',
    async function (this: ScenarioWorld, text: string, agent: string) {
        if (this.factory !== 'without-evaluator') return await giveResult(text, agent);
        this.resultTaken = await giveEvaluationResultWithoutEvaluator(agent, await resultOf(text, agent));
    }
);

Then('the factory refuses the result', function (this: ScenarioWorld) {
    assert.equal(this.resultTaken, false);
});

Given('the agent {quoted} is a draft that uses the tool {quoted}', async (_agent: string, title: string) => {
    const tool = toolOf(title);
    await prepareCompanyTool(tool, ['human-resources']);
    await enterAccess(tool.name, { [tool.variable]: keyOf(title) });
    await draftLeaveAgent(title);
});

Given('the IT has withdrawn the tool {quoted} from the HR team', async (title: string) => {
    await prepareCompanyTool(toolOf(title), ['finance']);
});

When('the evaluator asks the factory for the agent {quoted} to evaluate', async function (this: ScenarioWorld, agent: string) {
    this.agentToEvaluate = await askAgentToEvaluate(agent);
    this.evaluatorAnswer = this.agentToEvaluate.status;
});

Then('the evaluator gets the last definition of the agent {quoted} and its identity', async function (this: ScenarioWorld, agent: string) {
    const given = this.agentToEvaluate;
    assert.ok(given?.status === 'evaluable', JSON.stringify(given));
    assert.equal(given.digest, digestOf(await readWorkspaceFile(agent, `${agent}.yaml`)));
    assert.equal(given.uid, await uidOf(agent));
});

Then('the evaluator is told that the agent {quoted} has no definition to evaluate', function (this: ScenarioWorld, _agent: string) {
    const given = this.agentToEvaluate;
    assert.ok(given?.status === 'refused' && /définition/.test(given.reason), JSON.stringify(given));
});

Then('the evaluator is told why the agent {quoted} may not be evaluated', function (this: ScenarioWorld, _agent: string) {
    const given = this.agentToEvaluate;
    assert.ok(given?.status === 'refused' && /\S/.test(given.reason), JSON.stringify(given));
});

Then('the evaluator is told that the factory no longer knows the agent {quoted}', function (this: ScenarioWorld, _agent: string) {
    assert.equal(this.evaluatorAnswer, 'unknown');
});

// The factory's web app shows the evaluation, its page and its tab, only as the factory's settings say.
Then('the factory does not offer the evaluation of the agent {quoted}', async function (this: ScenarioWorld, _agent: string) {
    assert.equal((await readSettings(this.factory)).evaluation, false);
});
