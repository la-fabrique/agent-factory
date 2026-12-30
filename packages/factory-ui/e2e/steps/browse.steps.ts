import { expect } from '@playwright/test';
import { Before, chatUrl, Given, Then, When } from './fixtures.ts';
import { REVISED_SUPPORT_RH_YAML } from './publish.steps.ts';
import { signIn } from './sign-in.ts';

Before(async ({ stack }) => {
    await stack.reset();
});

Given('the validated MCP servers are "{word}" and "{word}"', async ({ stack }, first: string, second: string) => {
    expect((await stack.validatedMcpServerNames()).sort()).toEqual([first, second].sort());
});

When('Paul browses the agents in the factory', async ({ paul }) => {
    await paul.opens('/agents');
});

Then('the factory shows the agent "{word}" in the state "{word}"', async ({ paul }, agent: string, state: string) => {
    // The page of an agent does not show its state: the list does.
    if (new URL(paul.page.url()).pathname === `/agents/${agent}`) await paul.opens('/agents');
    await expect(paul.agentState(agent)).toHaveText(state);
});

When('Paul opens the agent "{word}" from the factory', async ({ paul }, agent: string) => {
    await paul.cannotReachTheChat();
    await paul.signsIn('/agents');
    const newTab = paul.page.context().waitForEvent('page');
    await paul
        .agent(agent)
        .getByRole('link', { name: `Open the agent “${agent}” in the chat` })
        .click();
    paul.chatTab = await newTab;
});

// Only the address the browser leaves for is checked: the chat cannot be reached from the test container.
Then('the chat opens a new conversation with the agent "{word}"', async ({ paul }, agent: string) => {
    const link = new URL(chatUrl);
    link.searchParams.set('agent', agent);
    await expect(paul.chatTab).toHaveURL(link.href);
});

When('Paul browses the MCP servers in the factory', async ({ paul }) => {
    await paul.opens('/mcp-servers');
});

Then('the factory shows the MCP servers "{word}" and "{word}"', async ({ paul }, first: string, second: string) => {
    await expect(paul.mcpServerNames()).toHaveCount(2);
    expect((await paul.mcpServerNames().evaluateAll(rows => rows.map(row => row.getAttribute('data-mcp-server')))).sort()).toEqual([first, second].sort());
});

// A scenario on what the factory shows at sign-in has it as its When.
for (const step of [Given, When])
    step('Paul is signed in to the factory', async ({ paul }) => {
        await paul.cannotReachTheChat();
        await paul.signsIn('/');
    });

When('Paul opens the chat from the factory', async ({ paul }) => {
    await paul.page.getByRole('link', { name: 'Open the chat' }).click();
});

Then("Paul arrives in the company's chat", async ({ paul }) => {
    await expect(paul.page).toHaveURL(new URL(chatUrl).href);
});

When('Paul chooses to describe a new agent from the factory', async ({ paul }) => {
    await paul.page.getByRole('link', { name: 'Create a new agent' }).click();
    await paul.page.locator('[data-role="create-with-assistant"]').click();
});

Given('the published agent "{word}" has a new version that is a draft', async ({ stack }, agent: string) => {
    await stack.submitAgentDefinition(agent, REVISED_SUPPORT_RH_YAML);
});

Then('the factory shows that the agent "{word}" has a new version "{word}"', async ({ paul }, agent: string, state: string) => {
    await expect(paul.agent(agent).locator('[data-role="new-version"]')).toContainText('New version');
    await expect(paul.agent(agent).locator('[data-role="new-version-state"]')).toHaveText(state);
});

// Nothing answers at the app's address: the browser is shown an empty page there instead.
When('Paul opens the app "{word}" from the factory', async ({ paul }, app: string) => {
    await paul.page.context().route('http://intranet.example.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>App</title>' }));
    await paul.page.getByRole('link', { name: app }).click();
});

Then('Paul arrives in the app "Intranet"', async ({ paul }) => {
    await expect(paul.page).toHaveURL('http://intranet.example.com/');
});

Then('the factory does not offer to open the app "Agent monitoring"', async ({ paul }) => {
    // The intranet comes with the same answer: once it shows, a missing link is not one still loading.
    await expect(paul.page.getByRole('link', { name: 'Intranet' })).toBeVisible();
    await expect(paul.page.getByRole('link', { name: 'Agent monitoring' })).toHaveCount(0);
});

When('Jean is signed in to the factory', async ({ page }) => {
    await signIn(page, 'jean', '/');
});

Then('the factory offers to open the app "{word} {word}"', async ({ page }, first: string, second: string) => {
    await expect(page.getByRole('link', { name: `${first} ${second}` })).toBeVisible();
});

Then('the factory keeps the pages of the agent creators from Jean', async ({ page }) => {
    // The chat's link comes with the same settings: once it shows, a missing link is not one still loading.
    await expect(page.getByRole('link', { name: 'Open the chat' })).toBeVisible();
    for (const name of ['Create a new agent', 'Open the evaluator', 'Agent registry', 'Tool registry'])
        await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
});
