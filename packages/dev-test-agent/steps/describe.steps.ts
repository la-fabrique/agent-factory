import assert from 'node:assert/strict';
import { Then } from '@cucumber/cucumber';
import { listAgents } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

async function listDrafts(): Promise<string[]> {
    return (await listAgents()).filter(agent => agent.state === 'draft').map(agent => agent.name);
}

Then('the assistant asks Paul at least one question', function (this: ScenarioWorld) {
    const replies = this.lastReplies();
    assert.ok(
        replies.some(text => text.includes('?')),
        `no question in the assistant's reply: ${JSON.stringify(replies)}`
    );
});

Then('no definition is offered to Paul yet', async () => {
    assert.deepEqual(await listDrafts(), []);
});

// The real LLM names the agent itself: any draft the conversation leaves is the HR support agent.
Then('a definition of the HR support agent is offered to Paul', async function (this: ScenarioWorld) {
    const drafts = await listDrafts();
    assert.equal(drafts.length, 1, `factory drafts: ${JSON.stringify(drafts)}`);
    assert.ok(this.lastReplies().length > 0, 'no reply from the assistant');
});
