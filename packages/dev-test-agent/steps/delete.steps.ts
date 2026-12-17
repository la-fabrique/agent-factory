import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { deleteAgentInFactory, listAgents, listToolRequests } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

When('Paul deletes the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    this.deletionRefusal = await deleteAgentInFactory(this.factory, agent);
});

Given('Paul has deleted the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    const uid = (await listAgents()).find(listed => listed.name === agent)?.uid;
    if (uid !== undefined) this.deletedUids.set(agent, uid);
    const refusal = await deleteAgentInFactory(this.factory, agent);
    assert.equal(refusal, undefined, `agent not deleted: ${refusal}`);
});

Then('Paul sees why the agent is not deleted', function (this: ScenarioWorld) {
    assert.match(this.deletionRefusal ?? '', /\S/, 'the factory deleted the agent');
});

Then('the factory shows that no agent needs the requested tool {quoted}', async (tool: string) => {
    const requested = (await listToolRequests()).find(listed => listed.name === tool);
    assert.deepEqual(requested?.neededBy, [], `requested tool: ${JSON.stringify(requested)}`);
});

Then('the assistant is told that the agent {quoted} was deleted', function (this: ScenarioWorld, agent: string) {
    assert.ok(this.toolReply?.isError, JSON.stringify(this.toolReply));
    assert.match(this.toolReply.text, new RegExp(`« ${agent} » a été supprimé`));
});

Then('the factory tells the agent {quoted} apart from the deleted one', async function (this: ScenarioWorld, agent: string) {
    const deletedUid = this.deletedUids.get(agent);
    const startedUid = this.toolReply?.content.uid;
    const listedUid = (await listAgents()).find(listed => listed.name === agent)?.uid;
    assert.ok(deletedUid !== undefined, `no uid known for the deleted agent "${agent}"`);
    assert.ok(typeof startedUid === 'string', JSON.stringify(this.toolReply));
    assert.notEqual(startedUid, deletedUid);
    assert.equal(listedUid, startedUid);
});
