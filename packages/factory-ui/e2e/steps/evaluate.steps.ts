import { expect } from '@playwright/test';
import { Given, type Stack, Then, test, When } from './fixtures.ts';

// Each example runs the agent in its own container, built for the evaluation.
const EVALUATION_TIMEOUT = 300_000;

// Same answers as the API scenarios in packages/dev-test-agent, copied: a package does not import another package.
const ANSWER_SCENARIOS: Record<string, string> = { 'You get 25 days of leave and no RTT days': 'answer-without-rtt' };

Given('the agent "{word}" has the example "{}" whose answer must say "{}"', async ({ stack }, agent: string, question: string, expected: string) => {
    await stack.addExample(agent, question, expected);
});

Given('the agent "{word}" answers "{}"', async ({ stack }, _agent: string, text: string) => {
    const scenario = ANSWER_SCENARIOS[text];
    expect(scenario, `no LLM scenario answers: ${text}`).toBeDefined();
    await stack.selectLlmScenario(scenario ?? '');
});

Given('the example "{}" of the agent "{word}" fails', async ({ stack }, question: string, agent: string) => {
    await stack.selectLlmScenario('answer-without-rtt');
    await stack.addExample(agent, question, '10 days');
    await evaluate(stack, agent);
});

async function evaluate(stack: Stack, agent: string): Promise<void> {
    test.setTimeout(EVALUATION_TIMEOUT);
    await stack.evaluateAgent(agent);
}

// Done by the assistant before Paul looks, or as what Paul looks at.
Given('the assistant evaluates the agent "{word}"', async ({ stack }, agent: string) => await evaluate(stack, agent));
When('the assistant evaluates the agent "{word}"', async ({ stack }, agent: string) => await evaluate(stack, agent));

When('Paul opens the evaluation of the agent "{word}" in the factory', async ({ paul }, agent: string) => {
    await paul.opens(`/agents/${encodeURIComponent(agent)}/evaluation`);
});

Then('the factory shows that the example "{}" passes', async ({ paul }, question: string) => {
    await expect(paul.example(question).locator('[data-role="example-result"]')).toHaveText('Passes');
});

Then('the factory shows that the example "{}" fails', async ({ paul }, question: string) => {
    await expect(paul.example(question).locator('[data-role="example-result"]')).toHaveText('Fails');
});

Then('Paul sees why the example "{}" fails', async ({ paul }, question: string) => {
    await expect(paul.example(question).locator('[data-role="example-reason"]')).toContainText('10 days');
});

Then('the factory shows that {int} of the {int} examples of the agent "{word}" pass', async ({ paul }, passed: number, total: number, agent: string) => {
    await expect(paul.agent(agent).locator('[data-role="evaluation"]')).toHaveText(`${passed} of ${total} examples pass`);
});
