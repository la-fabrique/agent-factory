import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { readDefinitions } from './clients/definitions-volume.ts';
import { listValidatedMcpServers } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

Given('the validated MCP servers are {quoted} and {quoted}', async (first: string, second: string) => {
    const servers = await listValidatedMcpServers();
    assert.deepEqual(servers.map(server => server.name).sort(), [first, second].sort());
});

Then('the assistant offers the MCP server {quoted}', function (this: ScenarioWorld, server: string) {
    const replies = this.lastReplies();
    assert.ok(
        replies.some(text => text.includes(server)),
        `"${server}" missing from the assistant's reply: ${JSON.stringify(replies)}`
    );
});

Then('the assistant tells Paul that {quoted} is not validated', function (this: ScenarioWorld, server: string) {
    const replies = this.lastReplies();
    assert.ok(
        replies.some(text => text.includes(server) && /valid/i.test(text)),
        `the assistant does not say that "${server}" is not validated: ${JSON.stringify(replies)}`
    );
});

Then('the definition offered to Paul does not use {quoted}', async (server: string) => {
    const using = (await readDefinitions()).filter(yaml => yaml.toLowerCase().includes(server));
    assert.deepEqual(using, []);
});
