import { expect } from '@playwright/test';
import { Before, chatUrl, Given, Then, When } from './fixtures.ts';

Before(async ({ stack }) => {
    await stack.reset();
});

Given('the validated MCP servers are "{word}" and "{word}"', async ({ stack }, first: string, second: string) => {
    expect((await stack.validatedMcpServerNames()).sort()).toEqual([first, second].sort());
});

When('Paul browses the agents in the factory', async ({ paul }) => {
    await paul.signsIn('/agents');
});

Then('the factory shows the agent "{word}" in the state "{word}"', async ({ paul }, agent: string, state: string) => {
    await expect(paul.agentState(agent)).toHaveText(state);
});

When('Paul opens the agent "{word}" from the factory', async ({ paul }, agent: string) => {
    await paul.cannotReachTheChat();
    await paul.signsIn('/agents');
    await paul
        .agent(agent)
        .getByRole('link', { name: `Open the agent “${agent}” in the chat` })
        .click();
});

// Only the address the browser leaves for is checked: the chat cannot be reached from the test container.
Then('the chat opens a new conversation with the agent "{word}"', async ({ paul }, agent: string) => {
    const link = new URL(chatUrl);
    link.searchParams.set('agent', agent);
    await expect(paul.page).toHaveURL(link.href);
});

When('Paul browses the MCP servers in the factory', async ({ paul }) => {
    await paul.signsIn('/mcp-servers');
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
