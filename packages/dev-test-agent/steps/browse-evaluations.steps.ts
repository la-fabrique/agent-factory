import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listEvaluations, listEvaluatorAgents, readEvaluationRecord, readExampleHistory } from './clients/evaluator.ts';
import { submitAgentDefinition } from './clients/factory.ts';
import { imposeReplies } from './clients/llm.ts';
import { EVALUATION_TIMEOUT, evaluate, recordExampleOfAStartedAgent } from './evaluate.steps.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

// Three examples, and what the agent under evaluation answers as Paul improves it: none, then two, then all pass.
const EXAMPLES = [
    { question: 'How many days of leave do I get?', expected: '25 days' },
    { question: 'How many RTT days do I get?', expected: '10 days' },
    { question: 'How many days can I carry over?', expected: '5 days' }
];
const ANSWERING: Record<number, string> = { 0: 'answer-nothing', 2: 'answer-every-example', 3: 'answer-with-carry-over' };
const THREE_EVALUATIONS = { timeout: 3 * EVALUATION_TIMEOUT.timeout };

Given(
    'the agent {quoted} was evaluated three times, with {int}, then {int}, then {int} of its {int} examples passing',
    THREE_EVALUATIONS,
    async function (this: ScenarioWorld, agent: string, first: number, second: number, third: number, total: number) {
        assert.equal(total, EXAMPLES.length);
        await submitAgentDefinition(agent, SUPPORT_RH_YAML);
        for (const example of EXAMPLES) await recordExampleOfAStartedAgent(agent, example.question, example.expected);
        for (const passing of [first, second, third]) {
            const script = ANSWERING[passing];
            assert.ok(script !== undefined, `no LLM script passes ${passing} examples`);
            if ((await imposeReplies(script)) === 'skipped') return 'skipped';
            await evaluate(this, agent);
        }
        return undefined;
    }
);

Given('the agent {quoted} of the HR team was evaluated', EVALUATION_TIMEOUT, async function (this: ScenarioWorld, agent: string) {
    if ((await imposeReplies('answer-every-example')) === 'skipped') return 'skipped';
    await submitAgentDefinition(agent, SUPPORT_RH_YAML);
    await recordExampleOfAStartedAgent(agent, EXAMPLES[0]?.question ?? '', EXAMPLES[0]?.expected ?? '');
    await evaluate(this, agent);
    return undefined;
});

When('Paul opens the agent {quoted} in the evaluator', async function (this: ScenarioWorld, agent: string) {
    this.evaluatorEvaluations = await listEvaluations(agent);
});

When('Paul opens the last evaluation of the agent {quoted} in the evaluator', async function (this: ScenarioWorld, agent: string) {
    const [last] = await listEvaluations(agent);
    assert.ok(last !== undefined, `${agent} has no evaluation`);
    this.evaluatorEvaluation = await readEvaluationRecord(agent, last.id);
});

When('Paul opens the example {quoted} of the agent {quoted} in the evaluator', async function (this: ScenarioWorld, question: string, agent: string) {
    this.exampleHistory = await readExampleHistory(agent, question);
});

When('Julie, of the sales team, browses the agents in the evaluator', async function (this: ScenarioWorld) {
    this.evaluatorAgents = await listEvaluatorAgents('julie');
});

Then(
    'the evaluator shows {int} evaluations of the agent {quoted}, the latest with {int} of {int} examples passing',
    function (this: ScenarioWorld, count: number, _agent: string, passed: number, total: number) {
        const evaluations = this.evaluatorEvaluations ?? [];
        assert.equal(evaluations.length, count, JSON.stringify(evaluations));
        assert.deepEqual({ passed: evaluations[0]?.passed, total: evaluations[0]?.total }, { passed, total });
    }
);

Then('the evaluator shows that the example {quoted} passes', function (this: ScenarioWorld, question: string) {
    assert.equal(this.evaluatorEvaluation?.examples.find(example => example.question === question)?.passed, true);
});

Then('the evaluator shows that the example {quoted} fails', function (this: ScenarioWorld, question: string) {
    assert.equal(this.evaluatorEvaluation?.examples.find(example => example.question === question)?.passed, false);
});

Then('the evaluator shows the result of the example in each of the {int} evaluations', function (this: ScenarioWorld, count: number) {
    assert.equal(this.exampleHistory?.outcomes.length, count, JSON.stringify(this.exampleHistory));
});

Then('the evaluator shows the agent {quoted}', function (this: ScenarioWorld, agent: string) {
    assert.ok(
        (this.evaluatorAgents ?? []).some(listed => listed.name === agent),
        JSON.stringify(this.evaluatorAgents)
    );
});
