import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';

Given('the HR support agent is a draft', async ({ stack }) => {
    await stack.submitAgentDefinition('support-rh', SUPPORT_RH_YAML);
});

Given('the agent "{word}" is a draft', async ({ stack }, agent: string) => {
    await stack.submitAgentDefinition(agent, SUPPORT_RH_YAML);
});

When('Paul declares the agent "{word}" ready in the factory', async ({ paul }, agent: string) => {
    await paul.signsIn('/agents');
    await paul.agent(agent).getByRole('button', { name: 'Declare ready' }).click();
});

// What the factory shows, whichever way Paul declared the agent ready.
Then('the agent "{word}" is ready', async ({ paul }, agent: string) => {
    if (!paul.page.url().endsWith('/agents')) await paul.page.goto('/agents');
    await expect(paul.agentState(agent)).toHaveText('Ready');
});

Then('the agent "{word}" is not ready', async ({ paul }, agent: string) => {
    await expect(paul.agentState(agent)).not.toHaveText('Ready');
});

Then('Paul sees why the agent is not ready', async ({ paul }) => {
    // The refusal comes as a toast, whose text is also copied for screen readers.
    await expect(paul.page.getByRole('region', { name: 'Notifications' }).getByText('The agent was not declared ready')).toBeVisible();
});
