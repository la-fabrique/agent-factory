import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';

const contentOf = (path: string): string => `# ${path}\n\nWhat the assistant understood: an agent that answers employees about leave.\n`;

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
    // Line by line, without the line numbers shown beside the code; the final line break is not a line of its own.
    const lines = paul.page.locator('[data-role="file-content"] [data-slot="code-block-line"] > span:last-child');
    await expect(lines).toHaveText(contentOf(path).replace(/\n$/, '').split('\n'));
});

// The assistant itself is out of reach of the browser tests: its factory tools are called as it would call them.
Given('Paul has named the agent "{word}" with the assistant', async ({ stack }, agent: string) => {
    await stack.startAgent(agent);
});

Given('the assistant has written the need of the agent "{word}"', async ({ stack }, agent: string) => {
    await stack.writeWorkspaceFile(agent, 'need.md', contentOf('need.md'));
});

// The factory gives the address Paul's browser knows the UI under; the test browser reaches it under its service name.
When('Paul opens the link the assistant gave him', async ({ paul, stack }) => {
    expect(stack.lastFileLink, 'the factory gave no link').toBeDefined();
    const link = new URL(stack.lastFileLink ?? '');
    await paul.page.goto(`${link.pathname}${link.search}`);
});
