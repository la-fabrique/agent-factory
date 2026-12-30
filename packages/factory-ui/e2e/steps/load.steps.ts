import { expect } from '@playwright/test';
import { type Paul, Then, When } from './fixtures.ts';

const loadingDialog = (paul: Paul) => paul.page.locator('[data-role="loading"]');
const askButton = (paul: Paul) => paul.page.getByRole('button', { name: 'Load an agent', exact: true });

/**
 * From the home page to the page that creates an agent, once it knows which repositories are configured: a missing
 * button is then not one still loading.
 */
async function choosesToCreateAnAgent(paul: Paul): Promise<{ repositories: unknown[] }> {
    await paul.opens('/');
    const repositories = paul.page.waitForResponse(response => response.url().endsWith('/api/backup-repositories'));
    await paul.page.locator('[data-role="create-agent"]').click();
    return (await (await repositories).json()) as { repositories: unknown[] };
}

When('Paul opens the factory', async ({ paul }) => {
    await choosesToCreateAnAgent(paul);
});

Then('the factory offers to load an agent', async ({ paul }) => {
    await expect(askButton(paul)).toBeVisible();
});

Then('the factory does not offer to load an agent', async ({ paul }) => {
    expect(await choosesToCreateAnAgent(paul)).toEqual({ repositories: [] });
    await expect(paul.page.getByRole('heading', { name: 'Create a new agent' })).toBeVisible();
    await expect(askButton(paul)).toHaveCount(0);
});

When('Paul loads the agent from the folder {string} of the repository {string} in the factory', async ({ paul }, folder: string, repository: string) => {
    await choosesToCreateAnAgent(paul);
    await askButton(paul).click();
    const dialog = loadingDialog(paul);
    await dialog.getByLabel('Repository').selectOption(repository);
    await dialog.getByLabel('Folder of the agent').fill(folder);
    await dialog.getByRole('button', { name: 'Load the agent' }).click();
    await expect(dialog.locator('[data-loaded]')).toBeVisible();
    await dialog.locator('[data-role="loaded-agent"]').click();
    await expect(paul.page).toHaveURL(/\/agents\/[a-z0-9-]+$/);
});
