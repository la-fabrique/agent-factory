import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { readExamples } from './clients/evaluator.ts';
import { expectReplies, isRealLlm } from './clients/llm.ts';
import { agreeWithTheNeedOfTheHrSupportAgent, finishTheDefinition } from './conversation.steps.ts';
import { EVALUATION_TIMEOUT } from './evaluate.steps.ts';
import type { ScenarioWorld } from './world.ts';

// The assistant answers in Paul's language: French or English.
const SAYS_WHAT_THE_ANSWER_MUST_SAY = /(doit dire|must say)/i;
// A question set apart by quotes, as an LLM writes an example: « … ? », "… ?".
const QUOTED_QUESTION = /[«"“][^»"”]*\?\s*[»"”]/;
const MUST_NOT_ANSWER = /(hors (du )?(périmètre|sujet)|ne doit pas répondre|out of scope|must not answer)/i;
const PASSES = /(passe|pass|réussi|succeed)/i;
const FAILS = /(échoue|échec|fail)/i;

// The line of the reply about one example: the assistant tells each example's result apart.
function lineAbout(reply: string, question: string): string {
    const line = reply.split('\n').find(text => text.includes(question));
    assert.ok(line !== undefined, `the example "${question}" is not mentioned: ${reply}`);
    return line;
}

Then('the assistant offers Paul examples, each with what the answer must say', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    const examples = reply.split('\n').filter(line => QUOTED_QUESTION.test(line) && SAYS_WHAT_THE_ANSWER_MUST_SAY.test(line));
    assert.ok(examples.length >= 2, `no examples with what the answer must say: ${reply}`);
});

Then('the assistant offers Paul an example of a question the agent must not answer', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), MUST_NOT_ANSWER);
});

Then('the assistant asks Paul for questions his team asks, with what the answer must say', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    assert.ok(/(équipe|team)/i.test(reply) && reply.includes('?'), `no question asked about the team's questions: ${reply}`);
});

// The examples are the assistant's choice: a real LLM cannot be made to offer this one.
Given(
    'the assistant has offered the example {quoted} whose answer must say {quoted}',
    async function (this: ScenarioWorld, question: string, expected: string) {
        if (isRealLlm) return 'skipped';
        await agreeWithTheNeedOfTheHrSupportAgent(this);
        await finishTheDefinition(this);
        const reply = this.lastReply();
        assert.ok(reply.includes(question) && reply.includes(expected), `the example "${question}" is not offered: ${reply}`);
        return undefined;
    }
);

When('Paul accepts the example {quoted}', async function (this: ScenarioWorld, question: string) {
    await expectReplies('accept-the-offered-example');
    await this.paulWrites(`Je garde l'exemple « ${question} ».`);
});

When('Paul declines the example {quoted}', async function (this: ScenarioWorld, question: string) {
    await expectReplies('decline-the-offered-example');
    await this.paulWrites(`Je ne garde pas l'exemple « ${question} ».`);
});

Then('the agent {quoted} has no example {quoted}', async (agent: string, question: string) => {
    const { examples } = await readExamples(agent);
    assert.ok(!examples.some(example => example.question === question), JSON.stringify(examples));
});

Then('the assistant asks Paul what the answer must say', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    assert.ok(SAYS_WHAT_THE_ANSWER_MUST_SAY.test(reply) && reply.includes('?'), `the assistant does not ask what the answer must say: ${reply}`);
});

When('Paul asks the assistant to check the agent on his examples', EVALUATION_TIMEOUT, async function (this: ScenarioWorld) {
    await this.paulWrites("Vérifie l'agent sur mes exemples.");
});

Then('the assistant tells Paul that the example {quoted} passes', function (this: ScenarioWorld, question: string) {
    const line = lineAbout(this.whatPaulIsTold(), question);
    assert.ok(PASSES.test(line) && !FAILS.test(line), line);
});

// Why: the reply says what the answer must say, which the agent's answer lacks.
Then('the assistant tells Paul that the example {quoted} fails, and why', async function (this: ScenarioWorld, question: string) {
    const reply = this.whatPaulIsTold();
    assert.match(lineAbout(reply, question), FAILS);
    const expected = (await readExamples('support-rh')).examples.find(example => example.question === question)?.expected ?? '';
    assert.ok(expected !== '' && reply.includes(expected), `no reason given for "${question}": ${reply}`);
});

Then('the assistant tells Paul that all the examples of the agent {quoted} pass', async function (this: ScenarioWorld, agent: string) {
    const { passed, total, outOfDate } = await readExamples(agent);
    assert.deepEqual({ passed, total, outOfDate }, { passed: total, total, outOfDate: false });
    const reply = this.lastReply();
    assert.ok(PASSES.test(reply) && !FAILS.test(reply), reply);
});
