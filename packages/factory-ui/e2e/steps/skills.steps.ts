import { expect } from '@playwright/test';
import { Given, Then, When } from './fixtures.ts';

const skillPath = (skill: string): string => `.agents/skills/${skill}/SKILL.md`;
const FIRST_STEP = 'Ask for the expected date of birth.';

// The assistant itself is out of reach of the browser tests: its factory tools are called as it would call them.
Given('Paul has agreed with the need of the HR support agent', async ({ stack }) => {
    await stack.startAgent('support-rh');
    await stack.writeWorkspaceFile('support-rh', 'need.md', '# Need\n\nAnswers employees about leave.\n');
});

Given('the assistant has written the skill "{word}" of the agent "{word}"', async ({ stack }, skill: string, agent: string) => {
    const header = `---\nname: ${skill}\ndescription: How to handle a maternity leave.\n---\n`;
    await stack.writeWorkspaceFile(agent, skillPath(skill), `${header}\n1. ${FIRST_STEP}\n`);
});

When('Paul opens the link to the skill the assistant gave him', async ({ paul, stack }) => {
    await paul.opensFileLink(stack.lastFileLink);
});

Then('the factory shows the skill "{word}"', async ({ paul }, skill: string) => {
    await expect(paul.workspaceFile(skillPath(skill)).getByRole('link')).toHaveAttribute('aria-current', 'page');
    await expect(paul.page.locator('[data-role="file-content"]').getByRole('listitem')).toHaveText(FIRST_STEP);
});
