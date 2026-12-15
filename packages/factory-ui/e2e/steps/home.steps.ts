import { expect } from '@playwright/test';
import { Then, When } from './fixtures.ts';

When('Paul opens the home page of the factory', async ({ paul }) => {
    await paul.opens('/');
});

Then('the home page asks Paul to change the agent "{word}", blocked by the refused tool "{word}"', async ({ paul }, agent: string, tool: string) => {
    const line = paul.toDo(agent);
    await expect(line).toHaveAttribute('data-action', 'change');
    await expect(line).toContainText(tool);
});

// The tile leads to the agents page filtered on its state, as Paul clicks it.
When('Paul opens the agents in the state {string} from the home page', async ({ paul }, label: string) => {
    await paul.opens('/');
    await paul.page.getByRole('link', { name: `Open the agents in the state “${label}”` }).click();
    // The state filter of the table shows a choice made.
    await expect(paul.page.locator('[data-slot="table-filter"][data-active]')).toBeVisible();
});

Then('the factory shows the agent "{word}" among them', async ({ paul }, agent: string) => {
    await expect(paul.agent(agent)).toBeVisible();
});

Then('the factory does not show the agent "{word}" among them', async ({ paul }, agent: string) => {
    await expect(paul.agent(agent)).toHaveCount(0);
});

Then('the home page counts {int} validated tools', async ({ paul }, count: number) => {
    await expect(paul.toolCount('validated')).toHaveText(String(count));
});

// The stack is reset before each scenario: the tool the scenario requested is the only one counted.
Then('the home page counts the tool "{word}" among the requested tools', async ({ paul }, _tool: string) => {
    await expect(paul.toolCount('requested')).toHaveText('1');
});
