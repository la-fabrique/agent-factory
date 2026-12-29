import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';

const UNDERSTOOD = 'What the assistant understood: an agent that answers employees about leave.';
const contentOf = (path: string): string => `# ${path}\n\n${UNDERSTOOD}\n`;

Given('the assistant has started the agent "{word}"', async ({ stack }, agent: string) => {
    await stack.startAgent(agent);
});

Given('the assistant has written the file "{word}" of the agent "{word}"', async ({ stack }, path: string, agent: string) => {
    await stack.writeWorkspaceFile(agent, path, contentOf(path));
});

// Through the menu, from the page Paul is on, or from the home page once signed in.
When('Paul opens the workspace of the agent "{word}" in the factory', async ({ paul }, agent: string) => {
    if (!paul.isSignedIn) await paul.signsIn('/');
    await paul.page.getByRole('link', { name: 'Agent registry' }).first().click();
    await paul
        .agent(agent)
        .getByRole('link', { name: `Open the workspace of the agent “${agent}”` })
        .click();
});

Then('the factory shows the file "{word}"', async ({ paul }, path: string) => {
    await expect(paul.workspaceFile(path)).toBeVisible();
});

Then('Paul reads the content of the file "{word}"', async ({ paul }, path: string) => {
    await paul.workspaceFile(path).getByRole('link').click();
    const content = paul.page.locator('[data-role="file-content"]');
    await expect(content.getByRole('heading', { name: path })).toBeVisible();
    await expect(content.getByText(UNDERSTOOD, { exact: true })).toBeVisible();
});

// The assistant itself is out of reach of the browser tests: its factory tools are called as it would call them.
Given('Paul has named the agent "{word}" with the assistant', async ({ stack }, agent: string) => {
    await stack.startAgent(agent);
});

Given('the assistant has written the need of the agent "{word}"', async ({ stack }, agent: string) => {
    await stack.writeWorkspaceFile(agent, 'need.md', contentOf('need.md'));
});

When('Paul opens the link the assistant gave him', async ({ paul, stack }) => {
    await paul.opensLink(stack.lastLink);
});

// The conversation takes place in the chat (Agent Chat, another repository): the browser has nothing to open here.
Given('Paul opens a conversation with the assistant', () => {});

Given('Paul has asked the assistant to load the agent from the folder "{word}" of his repository', async ({ stack }, folder: string) => {
    await stack.loadAgent(folder, [
        { path: 'need.md', content: contentOf('need.md') },
        { path: `${folder}.yaml`, content: SUPPORT_RH_YAML }
    ]);
});

Then('the factory shows the content of the file "{word}" without Paul choosing it', async ({ paul }, path: string) => {
    await expect(paul.workspaceFile(path).getByRole('link')).toHaveAttribute('aria-current', 'page');
    await expect(paul.page.locator('[data-role="file-content"]').getByRole('heading', { name: path })).toBeVisible();
});

Then('the factory shows that the file "{word}" stays in the factory', async ({ paul }, path: string) => {
    await expect(paul.page.locator(`[data-section="need-files"] [data-file="${path}"]`)).toBeVisible();
});

Then('the factory shows that the file "{word}" is published with the agent', async ({ paul }, path: string) => {
    await expect(paul.page.locator(`[data-section="published-files"] [data-file="${path}"]`)).toBeVisible();
});

Given(
    'the assistant has written the file "{word}" of the agent "{word}" with the hidden note {string}',
    async ({ stack }, path: string, agent: string, note: string) => {
        await stack.writeWorkspaceFile(agent, path, `${contentOf(path)}\n[note]: # (${note})\n`);
    }
);

Then('Paul reads the note {string} in the source of the file "{word}"', async ({ paul }, note: string, path: string) => {
    await paul.workspaceFile(path).getByRole('link').click();
    const content = paul.page.locator('[data-role="file-content"]');
    await expect(content.getByRole('heading', { name: path })).toBeVisible();
    await expect(content).not.toContainText(note);
    await paul.page.getByRole('button', { name: 'Show the source' }).click();
    await expect(content).toContainText(note);
});
