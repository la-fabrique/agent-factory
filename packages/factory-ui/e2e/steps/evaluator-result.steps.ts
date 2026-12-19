import { expect } from '@playwright/test';
import { factoryApiWithoutEvaluatorUrl, Given, Then } from './fixtures.ts';

const RESULT = /^(\d+) of (\d+) examples pass$/;

// The factory web app talks to its API through its own address: the browser's calls go, unchanged, to the same
// factory started without an evaluator, which shares its agents.
Given('the company has installed no evaluator', async ({ paul }) => {
    await paul.page.context().route('**/api/**', async route => {
        const { pathname, search } = new URL(route.request().url());
        await route.continue({ url: `${factoryApiWithoutEvaluatorUrl}${pathname}${search}` });
    });
});

Given('the evaluator gave the result "{}" for the last definition of the agent "{word}"', async ({ stack }, text: string, agent: string) => {
    const [, passed = '', total = ''] = RESULT.exec(text) ?? [];
    expect(total, `not a result: ${text}`).not.toBe('');
    const examples = Array.from({ length: Number(total) }, (_, index) => ({
        question: `Question ${index + 1}`,
        expected: `Answer ${index + 1}`,
        passed: index < Number(passed),
        ...(index < Number(passed) ? {} : { reason: `The answer does not say "Answer ${index + 1}"` })
    }));
    await stack.giveEvaluationResult(agent, examples);
});

Given(
    'the evaluator gave the result where "{}" passes and "{}" fails for the agent "{word}"',
    async ({ stack }, passing: string, failing: string, agent: string) => {
        await stack.giveEvaluationResult(agent, [
            { question: passing, expected: '25 days', passed: true },
            { question: failing, expected: '10 days', passed: false, reason: 'The answer does not say "10 days"' }
        ]);
    }
);

// No tab leads to the evaluation, and its address leads back to the workspace once the factory said it has no evaluator.
Then('the factory does not offer the evaluation of the agent "{word}"', async ({ paul }, agent: string) => {
    const workspace = `/agents/${encodeURIComponent(agent)}`;
    await paul.page.goto(`${workspace}/evaluation`);
    await paul.page.waitForURL(url => url.pathname === workspace);
    await expect(paul.page.getByRole('tab', { name: 'Evaluation' })).toHaveCount(0);
});
