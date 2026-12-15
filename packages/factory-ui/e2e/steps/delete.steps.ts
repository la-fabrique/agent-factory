import { expect } from '@playwright/test';
import { Then, When } from './fixtures.ts';

// Withdrawing a published agent waits until the platform has stopped it.
const DELETION_TIMEOUT_MS = 60_000;

When('Paul deletes the agent "{word}" in the factory', async ({ paul }, agent: string) => {
    await paul.opens('/agents');
    await paul
        .agent(agent)
        .getByRole('button', { name: `Actions for the agent “${agent}”` })
        .click();
    await paul.page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = paul.page.getByRole('alertdialog');
    await expect(dialog).toContainText(`Delete the agent “${agent}”?`);
    const deletion = paul.page.waitForResponse(response => response.request().method() === 'DELETE', { timeout: DELETION_TIMEOUT_MS });
    await dialog.getByRole('button', { name: 'Delete' }).click();
    expect((await deletion).status()).toBe(200);
});

Then('the factory does not show the agent "{word}"', async ({ paul }, agent: string) => {
    await expect(paul.agent(agent)).toHaveCount(0);
});

Then('the chat does not offer the agent "{word}"', async ({ stack }, agent: string) => {
    expect(await stack.offeredAgents()).not.toContain(agent);
});

// The registry removes the deployment once it has removed the agent's container.
Then('no agent "{word}" runs on the platform', async ({ stack }, agent: string) => {
    expect(await stack.isDeployed(agent)).toBe(false);
});
