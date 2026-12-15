import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';

const MOVES: Record<string, string> = { 'being built': 'Mark as being built', refused: 'Mark as refused' };

Given('the tool "{word}" is requested for the agent "{word}"', async ({ stack }, tool: string, agent: string) => {
    await stack.requestTool(tool, agent);
});

Given('the tool "{word}" is being built for the agent "{word}"', async ({ stack }, tool: string, agent: string) => {
    await stack.requestTool(tool, agent);
    await stack.changeToolRequestState(tool, 'being-built');
});

Given('the tool "{word}" is refused for the agent "{word}"', async ({ stack }, tool: string, agent: string) => {
    await stack.requestTool(tool, agent);
    await stack.changeToolRequestState(tool, 'refused');
});

When(/^someone marks the requested tool "([^"]+)" as (being built|refused) in the factory$/, async ({ paul }, tool: string, move: string) => {
    await paul.opens('/mcp-servers');
    // Refusing sits in the row's menu, apart from the move that builds the tool.
    if (move === 'refused') {
        await paul
            .toolRequest(tool)
            .getByRole('button', { name: `Actions for the tool “${tool}”` })
            .click();
        await paul.page.getByRole('menuitem', { name: MOVES[move] }).click();
    } else {
        await paul.toolRequest(tool).getByRole('button', { name: MOVES[move] }).click();
    }
});

When('Paul changes the description of the requested tool "{word}" to {string}', async ({ paul }, tool: string, description: string) => {
    await paul.opens('/mcp-servers');
    await paul.toolRequest(tool).getByRole('textbox').fill(description);
    const saved = paul.page.waitForResponse(response => response.request().method() === 'PATCH' && response.url().includes(`/api/tool-requests/${tool}`));
    await paul.toolRequest(tool).getByRole('button', { name: 'Save the description' }).click();
    expect((await saved).status()).toBe(200);
});

Then('the factory shows the requested tool "{word}" in the state {string}', async ({ paul }, tool: string, state: string) => {
    await expect(paul.toolRequest(tool).locator('[data-role="tool-state"]')).toHaveText(state);
});

Then('the factory shows that the agent "{word}" needs the requested tool "{word}"', async ({ paul }, agent: string, tool: string) => {
    await expect(paul.toolRequest(tool).locator('[data-role="needed-by"]')).toContainText(agent);
});

// Read again from the factory, not from what Paul typed.
Then('the description of the requested tool "{word}" mentions {string}', async ({ paul }, tool: string, text: string) => {
    await paul.page.reload();
    await expect(paul.toolRequest(tool).getByRole('textbox')).toHaveValue(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

Then('the factory shows that the agent "{word}" waits for the tool "{word}"', async ({ paul }, agent: string, tool: string) => {
    await expect(paul.agent(agent).locator('[data-role="waits-for"]')).toContainText(tool);
});

Then('the factory shows that the agent "{word}" is blocked by the refused tool "{word}"', async ({ paul }, agent: string, tool: string) => {
    await expect(paul.agent(agent).locator('[data-role="blocked-by"]')).toContainText(tool);
});
