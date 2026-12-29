import { expect } from '@playwright/test';
import { Given, type Paul, Then, When } from './fixtures.ts';
import { addFile, readRepository } from './git-host.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';

const PROPOSED_REPOSITORY = 'agents-backup';
const branchOf = (agent: string): string => `backup/${agent}`;
const backupDialog = (paul: Paul) => paul.page.locator('[data-role="backup"]');
const askButton = (paul: Paul) => paul.page.getByRole('button', { name: 'Back up', exact: true });

async function askToBackUp(paul: Paul, agent: string): Promise<void> {
    await paul.opens(`/agents/${agent}`);
    await askButton(paul).click();
    await expect(backupDialog(paul).locator('[data-role="backup-branch"]')).toBeVisible();
}

async function confirmBackup(paul: Paul): Promise<void> {
    await backupDialog(paul).getByRole('button', { name: 'Back up the agent' }).click();
    await expect(backupDialog(paul).locator('[data-backup="backed-up"]')).toBeVisible();
}

const backupFiles = async (agent: string): Promise<string[]> => (await readRepository(PROPOSED_REPOSITORY)).branches[branchOf(agent)] ?? [];

Given('a platform administrator has configured the repository {string} for the backups', async ({ administrator }, repository: string) => {
    await administrator.configuresRepository(repository);
});

Given('a platform administrator has configured no repository for the backups', async ({ administrator }) => {
    await administrator.withdrawsEveryRepository();
});

Then('the factory does not offer to back up the agent {string}', async ({ paul }, agent: string) => {
    // Once the page knows there is no repository, a missing button is not one still loading.
    const repositories = paul.page.waitForResponse(response => response.url().endsWith('/api/backup-repositories'));
    await paul.opens(`/agents/${agent}`);
    expect(await (await repositories).json()).toEqual({ repositories: [] });
    await expect(paul.workspaceFile(`${agent}.yaml`)).toBeVisible();
    await expect(askButton(paul)).toHaveCount(0);
});

When('Paul backs up the agent {string} in the factory', async ({ paul }, agent: string) => {
    await askToBackUp(paul, agent);
    await confirmBackup(paul);
});

When('Paul backs up the agent {string} to the repository {string} in the factory', async ({ paul }, agent: string, repository: string) => {
    await askToBackUp(paul, agent);
    await backupDialog(paul).getByLabel('Repository').selectOption(repository);
    await confirmBackup(paul);
});

When('Paul backs up the agent {string} to the folder {string} in the factory', async ({ paul }, agent: string, folder: string) => {
    await askToBackUp(paul, agent);
    await backupDialog(paul).getByLabel('Folder').fill(folder);
    await confirmBackup(paul);
});

When('Paul asks to back up the agent {string} in the factory', async ({ paul }, agent: string) => {
    await askToBackUp(paul, agent);
});

Given('Paul has asked to back up the agent {string} in the factory', async ({ paul }, agent: string) => {
    await askToBackUp(paul, agent);
});

When('Paul does not confirm the backup', async ({ paul }) => {
    await backupDialog(paul).getByRole('button', { name: 'Cancel' }).click();
    await expect(backupDialog(paul)).toHaveCount(0);
});

Then(
    'the factory asks Paul to confirm the repository {string}, the folder {string} and the branch {string}',
    async ({ paul }, repository: string, folder: string, branch: string) => {
        const dialog = backupDialog(paul);
        await expect(dialog.getByLabel('Repository')).toHaveValue(repository);
        const fixedFolder = dialog.locator('[data-role="backup-folder"]');
        if ((await fixedFolder.count()) > 0) await expect(fixedFolder).toHaveText(folder);
        else await expect(dialog.getByLabel('Folder')).toHaveValue(folder);
        await expect(dialog.locator('[data-role="backup-branch"]')).toHaveText(branch);
    }
);

Then('the factory does not offer to change the folder', async ({ paul }) => {
    await expect(backupDialog(paul).locator('[data-role="backup-folder"]')).toBeVisible();
    await expect(backupDialog(paul).getByLabel('Folder')).toHaveCount(0);
});

Given('the repository {string} holds the agent {string} in the folder {string}', async ({ stack: _ }, repository: string, agent: string, folder: string) => {
    await addFile(repository, `${folder}/${agent}.yaml`, SUPPORT_RH_YAML);
});

Then('the repository {string} holds the backup of the agent {string}', async ({ stack: _ }, repository: string, agent: string) => {
    expect((await readRepository(repository)).branches[branchOf(agent)]).toContain(`${agent}/${agent}.yaml`);
});

Then('the repository {string} holds no backup of the agent {string}', async ({ stack: _ }, repository: string, agent: string) => {
    const { branches, pullRequests } = await readRepository(repository);
    expect(Object.keys(branches)).not.toContain(branchOf(agent));
    expect(pullRequests).toEqual([]);
});

Then('the backup of the agent {string} holds the file {string}', async ({ stack: _ }, agent: string, path: string) => {
    expect(await backupFiles(agent)).toContain(path);
});

Then('the backup of the agent {string} does not hold the file {string}', async ({ stack: _ }, agent: string, path: string) => {
    expect(await backupFiles(agent)).not.toContain(path);
});

Then('the factory gives Paul a link to the pull request of the backup of the agent {string}', async ({ paul }, agent: string) => {
    const { pullRequests } = await readRepository(PROPOSED_REPOSITORY);
    const [open] = pullRequests.filter(({ state, head }) => state === 'open' && head.ref === branchOf(agent));
    expect(open, JSON.stringify(pullRequests)).toBeDefined();
    await expect(backupDialog(paul).locator('[data-role="pull-request"]')).toHaveAttribute('href', open?.html_url ?? '');
});
