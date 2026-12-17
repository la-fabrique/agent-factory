import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { addExample, evaluateAgent, readExamples } from './clients/evaluator.ts';
import { type EvaluatedExample, listAgents, readEvaluation, startAgent } from './clients/factory.ts';
import { imposeReplies } from './clients/llm.ts';
import type { ScenarioWorld } from './world.ts';

// Each example runs the agent in its own container, built for the evaluation.
export const EVALUATION_TIMEOUT = { timeout: 300_000 };

// The mock answers each example with the scenario's answer; the judge passes an example when it says the expected text.
const ANSWER_SCENARIOS: Record<string, string> = {
    'You get 25 days of leave and no RTT days': 'answer-without-rtt',
    'You get 25 days of leave and 10 days of RTT': 'answer-every-example'
};

async function recordExample(agent: string, question: string, expected: string): Promise<void> {
    const reply = await addExample(agent, question, expected);
    assert.equal(reply.content.status, 'recorded', reply.text);
}

// An agent with an example is an agent of Paul's: the assistant has started it, before any definition.
export async function recordExampleOfAStartedAgent(agent: string, question: string, expected: string): Promise<void> {
    if (!(await listAgents()).some(listed => listed.name === agent)) assert.equal((await startAgent(agent)).content.status, 'started');
    await recordExample(agent, question, expected);
}

export async function answer(text: string): Promise<'skipped' | undefined> {
    const scenario = ANSWER_SCENARIOS[text];
    assert.ok(scenario !== undefined, `no LLM scenario answers: ${text}`);
    return imposeReplies(scenario);
}

export async function evaluate(world: ScenarioWorld, agent: string): Promise<void> {
    world.toolReply = await evaluateAgent(agent);
    assert.equal(world.toolReply.content.status, 'evaluated', world.toolReply.text);
}

async function exampleOf(world: ScenarioWorld, agent: string, question: string): Promise<EvaluatedExample> {
    world.evaluation ??= await readEvaluation(agent);
    const example = world.evaluation.examples.find(shown => shown.question === question);
    assert.ok(example !== undefined, `examples: ${JSON.stringify(world.evaluation.examples)}`);
    return example;
}

Given(
    'the agent {quoted} has the example {quoted} whose answer must say {quoted}',
    async function (this: ScenarioWorld, agent: string, question: string, expected: string) {
        if (this.stepRole === 'context') await recordExampleOfAStartedAgent(agent, question, expected);
        else assert.ok((await readExamples(agent)).examples.some(example => example.question === question && example.expected === expected));
    }
);

When(
    'the agent {quoted} gets the example {quoted} whose answer must say {quoted}',
    async (agent: string, question: string, expected: string) => await recordExample(agent, question, expected)
);

Given('the agent {quoted} has no example', async (agent: string) => {
    assert.deepEqual((await readExamples(agent)).examples, []);
});

Given('the agent {quoted} answers {quoted}', async (_agent: string, text: string) => await answer(text));

Given('the example {quoted} of the agent {quoted} fails', EVALUATION_TIMEOUT, async function (this: ScenarioWorld, question: string, agent: string) {
    if ((await answer('You get 25 days of leave and no RTT days')) === 'skipped') return 'skipped';
    await recordExample(agent, question, '10 days');
    await evaluate(this, agent);
    assert.equal((await exampleOf(this, agent, question)).result?.passed, false);
    return undefined;
});

Given('all the examples of the agent {quoted} pass', EVALUATION_TIMEOUT, async function (this: ScenarioWorld, agent: string) {
    if ((await answer('You get 25 days of leave and 10 days of RTT')) === 'skipped') return 'skipped';
    await recordExample(agent, 'How many days of leave do I get?', '25 days');
    await recordExample(agent, 'How many RTT days do I get?', '10 days');
    await evaluate(this, agent);
    const { passed, total } = await readEvaluation(agent);
    assert.deepEqual({ passed, total }, { passed: 2, total: 2 });
    return undefined;
});

When('the assistant evaluates the agent {quoted}', EVALUATION_TIMEOUT, async function (this: ScenarioWorld, agent: string) {
    this.toolReply = await evaluateAgent(agent);
});

When('Paul opens the evaluation of the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    this.evaluation = await readEvaluation(agent);
});

Then('the factory shows the result of the {int} examples of the agent {quoted}', async function (this: ScenarioWorld, count: number, agent: string) {
    this.evaluation = await readEvaluation(agent);
    assert.equal(this.evaluation.examples.length, count);
    assert.ok(
        this.evaluation.examples.every(example => example.result !== undefined),
        JSON.stringify(this.evaluation.examples)
    );
});

Then('the assistant is told that the agent {quoted} has no example to evaluate', function (this: ScenarioWorld, agent: string) {
    assert.match(this.toolReply?.text ?? '', new RegExp(`« ${agent} » n'a aucun exemple`));
});

Then('the assistant is told that the agent {quoted} has no definition to evaluate', function (this: ScenarioWorld, agent: string) {
    assert.match(this.toolReply?.text ?? '', new RegExp(`« ${agent} » n'a pas de définition`));
});

Then('the factory shows that the example {quoted} passes', async function (this: ScenarioWorld, question: string) {
    assert.equal((await exampleOf(this, 'support-rh', question)).result?.passed, true);
});

Then('the factory shows that the example {quoted} fails', async function (this: ScenarioWorld, question: string) {
    assert.equal((await exampleOf(this, 'support-rh', question)).result?.passed, false);
});

// In the evaluator once Paul opened an evaluation there, in the factory otherwise.
Then('Paul sees why the example {quoted} fails', async function (this: ScenarioWorld, question: string) {
    const opened = this.evaluatorEvaluation?.examples.find(example => example.question === question);
    const reason = opened === undefined ? (await exampleOf(this, 'support-rh', question)).result?.reason : opened.reason;
    assert.match(reason ?? '', /\S/);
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
