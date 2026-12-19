import { expect } from '@playwright/test';
import { Before, chatUrl, Given, Then, When } from './fixtures.ts';
import { REVISED_SUPPORT_RH_YAML } from './publish.steps.ts';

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

Given('Paul is signed in to the factory', async ({ paul }) => {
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
    await paul.page.getByRole('link', { name: 'Describe a new agent' }).click();
});

Given('the published agent "{word}" has a new version that is a draft', async ({ stack }, agent: string) => {
    await stack.submitAgentDefinition(agent, REVISED_SUPPORT_RH_YAML);
});

Then('the factory shows that the agent "{word}" has a new version "{word}"', async ({ paul }, agent: string, state: string) => {
    await expect(paul.agent(agent).locator('[data-role="new-version"]')).toContainText('New version');
    await expect(paul.agent(agent).locator('[data-role="new-version-state"]')).toHaveText(state);
});
