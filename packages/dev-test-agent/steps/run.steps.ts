import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Given, Then } from '@cucumber/cucumber';
import { deployedAgent } from './clients/agent-deployer.ts';
import { listRegistryRuntimeTypes, tokenOf } from './clients/agent-registry.ts';
import { readAllFactoryFiles } from './clients/definitions-volume.ts';
import { llmKeysOf } from './clients/llm-key-registry.ts';
import type { ScenarioWorld } from './world.ts';

Given('the deployer does not respond', function (this: ScenarioWorld) {
    this.factory = 'without-deployer';
});

// The test factory publishes every agent from an image that serves nothing: its container stops at once.
Given('the agent {quoted} cannot start', function (this: ScenarioWorld, _agent: string) {
    this.factory = 'with-unstartable-agent';
});

Then('the deployer runs the agent {quoted}', async (agent: string) => {
    const deployed = await deployedAgent(agent);
    assert.equal(deployed?.state, 'ready', `deployer: ${JSON.stringify(deployed)}`);
});

// An External runtime starts nothing: the registry only gives the chat the address the deployer declared.
Then('the agent registry runs no agent', async () => {
    const types = await listRegistryRuntimeTypes();
    assert.deepEqual(
        types.filter(type => type !== 'External'),
        [],
        `runtimes of the registry: ${types}`
    );
});

Then('the deployer keeps the agent {quoted} running without restarting it', async function (this: ScenarioWorld, agent: string) {
    assert.equal((await deployedAgent(agent))?.state, 'ready');
    const keys = (await llmKeysOf(agent)).map(key => key.id);
    assert.deepEqual(keys, this.llmKeysAtPublication.get(agent), 'the agent got a new LLM key: it was started again');
});

// The token is read where the chat reads it; the key only by its hash: any secret-shaped string the factory keeps is
// hashed and compared.
Then('nothing the factory writes holds the token or the LLM key of the agent {quoted}', async (agent: string) => {
    const token = await tokenOf(agent);
    const keyHashes = new Set((await llmKeysOf(agent)).map(key => key.keyHash));
    assert.ok(keyHashes.size > 0, `no LLM key declared for ${agent}`);
    const files = await readAllFactoryFiles();
    assert.ok(files.length > 0, 'the factory keeps no file');
    for (const content of files) {
        assert.ok(!content.includes(token), 'a file of the factory holds the agent token');
        const candidates = content.match(/[A-Za-z0-9_-]{43}/g) ?? [];
        const leaked = candidates.filter(candidate => keyHashes.has(`sha256:${createHash('sha256').update(candidate).digest('hex')}`));
        assert.deepEqual(leaked, [], 'a file of the factory holds the LLM key');
    }
});
