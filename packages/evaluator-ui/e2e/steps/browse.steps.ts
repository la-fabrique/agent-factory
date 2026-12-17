import { expect } from '@playwright/test';
import { Before, Given, type Stack, Then, test, When } from './fixtures.ts';

// Each example runs the agent in its own container, built for the evaluation.
const EVALUATION_TIMEOUT = 300_000;

// Same definition, examples and answers as the API scenarios in packages/dev-test-agent, copied: a package does not
// import another package.
const SUPPORT_RH_YAML = `agents:
  root:
    model: haiku
    description: Répond aux salariés sur les congés
    instruction: |
      Tu réponds aux questions des salariés sur les congés, à partir du règlement de l'entreprise.
    toolsets:
      - type: shell
      - type: mcp
        allow_private_ips: true
        remote:
          url: http://rh-documents.dev.internal/mcp
          transport_type: streamable
models:
  haiku:
    provider: anthropic
    model: claude-haiku-5-5
`;
const EXAMPLES = [
    { question: 'How many days of leave do I get?', expected: '25 days' },
    { question: 'How many RTT days do I get?', expected: '10 days' },
    { question: 'How many days can I carry over?', expected: '5 days' }
];
const ANSWERING: Record<number, string> = { 0: 'answer-nothing', 2: 'answer-every-example', 3: 'answer-with-carry-over' };
const ANSWER_SCENARIOS: Record<string, string> = { 'You get 25 days of leave and no RTT days': 'answer-without-rtt' };

Before(async ({ stack }) => {
    await stack.reset();
});

async function evaluate(stack: Stack, agent: string): Promise<void> {
    test.setTimeout(test.info().timeout + EVALUATION_TIMEOUT);
    await stack.evaluateAgent(agent);
}

Given(
    'the agent "{word}" was evaluated three times, with {int}, then {int}, then {int} of its {int} examples passing',
    async ({ stack }, agent: string, first: number, second: number, third: number, total: number) => {
        expect(total).toBe(EXAMPLES.length);
        await stack.submitAgentDefinition(agent, SUPPORT_RH_YAML);
        for (const { question, expected } of EXAMPLES) await stack.addExample(agent, question, expected);
        for (const passing of [first, second, third]) {
            await stack.selectLlmScenario(ANSWERING[passing] ?? '');
            await evaluate(stack, agent);
        }
    }
);

Given('the agent "{word}" is a draft', async ({ stack }, agent: string) => {
    await stack.submitAgentDefinition(agent, SUPPORT_RH_YAML);
});

Given('the agent "{word}" has the example "{}" whose answer must say "{}"', async ({ stack }, agent: string, question: string, expected: string) => {
    await stack.addExample(agent, question, expected);
});

Given('the agent "{word}" answers "{}"', async ({ stack }, _agent: string, text: string) => {
    const scenario = ANSWER_SCENARIOS[text];
    expect(scenario, `no LLM scenario answers: ${text}`).toBeDefined();
    await stack.selectLlmScenario(scenario ?? '');
});

Given('the assistant evaluates the agent "{word}"', async ({ stack }, agent: string) => await evaluate(stack, agent));

When('Paul opens the agent "{word}" in the evaluator', async ({ paul }, agent: string) => {
    await paul.opens('/');
    await paul.page.getByRole('link', { name: agent }).click();
});

When('Paul opens the last evaluation of the agent "{word}" in the evaluator', async ({ paul }, agent: string) => {
    await paul.opens(`/agents/${encodeURIComponent(agent)}`);
    await paul.page.locator('[data-evaluation] a').first().click();
});

Then(
    'the evaluator shows {int} evaluations of the agent "{word}", the latest with {int} of {int} examples passing',
    async ({ paul }, count: number, _agent: string, passed: number, total: number) => {
        await expect(paul.page.locator('[data-evaluation]')).toHaveCount(count);
        await expect(paul.page.locator('[data-role="evaluation-result"]').first()).toHaveText(`${passed} of ${total} examples pass`);
    }
);

Then('the evaluator shows that the example "{}" passes', async ({ paul }, question: string) => {
    await expect(paul.row('example', question).locator('[data-role="example-result"]')).toHaveText('Passes');
});

Then('the evaluator shows that the example "{}" fails', async ({ paul }, question: string) => {
    await expect(paul.row('example', question).locator('[data-role="example-result"]')).toHaveText('Fails');
});

Then('Paul sees why the example "{}" fails', async ({ paul }, question: string) => {
    await expect(paul.row('example', question).locator('[data-role="example-reason"]')).toContainText('10 days');
});
