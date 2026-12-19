import { expect } from '@playwright/test';
import { Then, When } from './fixtures.ts';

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
