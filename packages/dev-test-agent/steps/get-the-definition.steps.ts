import assert from 'node:assert/strict';
import { Then } from '@cucumber/cucumber';
import { findAgentState } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

// Only an accepted definition becomes a draft: the factory's verdict, whatever the assistant says of it.
Then('the definition of the HR support agent is presented to Paul as valid', async () => {
    assert.equal(await findAgentState('support-rh'), 'draft');
});

Then('the definition is not presented to Paul as valid', async () => {
    assert.equal(await findAgentState('support-rh'), undefined);
});

Then('Paul sees why it is refused', function (this: ScenarioWorld) {
    assert.match(this.lastReply(), /Définition refusée :\n- \S/);
});
