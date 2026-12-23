import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { deployedAgent, requestedDeployments, selectDeployerScenario } from './clients/agent-deployer.ts';
import type { ScenarioWorld } from './world.ts';

Given('the deployer does not respond', function (this: ScenarioWorld) {
    this.factory = 'without-deployer';
});

Given('the agent {quoted} cannot start', async (_agent: string) => {
    await selectDeployerScenario('agents-do-not-start');
});

Then('the deployer runs the agent {quoted}', async (agent: string) => {
    const deployed = await deployedAgent(agent);
    assert.equal(deployed?.state, 'ready', `deployer: ${JSON.stringify(deployed)}`);
});

// The same revision tells the deployer to keep the agent as it runs.
Then('the factory asks the deployer again for the same version of the agent {quoted}', async (agent: string) => {
    const requests = await requestedDeployments(agent);
    assert.equal(requests.length, 2, `deployments asked for: ${JSON.stringify(requests)}`);
    assert.deepEqual(requests[1], requests[0]);
});
