import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listWorkspaceFiles, readWorkspaceFile, startAgent, tryToChangeWorkspaceFile, writeWorkspaceFile } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

const contentOf = (path: string): string => `# ${path}\n\nWhat the assistant understood: an agent that answers employees about leave.\n`;

Given('the assistant has started the agent {quoted}', async (agent: string) => {
    const reply = await startAgent(agent);
    assert.equal(reply.content.status, 'started', reply.text);
});

When('the assistant starts the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    this.toolReply = await startAgent(agent);
});

Given('the assistant has written the file {quoted} of the agent {quoted}', async (path: string, agent: string) => {
    const reply = await writeWorkspaceFile(agent, path, contentOf(path));
    assert.equal(reply.content.status, 'written', reply.text);
});

When('the assistant writes the file {quoted} of the agent {quoted}', async function (this: ScenarioWorld, path: string, agent: string) {
    this.toolReply = await writeWorkspaceFile(agent, path, contentOf(path));
});

Then('the workspace of the agent {quoted} holds the file {quoted}', async (agent: string, path: string) => {
    const files = await listWorkspaceFiles(agent);
    assert.ok(files?.includes(path), `files: ${JSON.stringify(files)}`);
});

Then('the workspace of the agent {quoted} does not hold the file {quoted}', async (agent: string, path: string) => {
    const files = await listWorkspaceFiles(agent);
    assert.ok(files !== undefined && !files.includes(path), `files: ${JSON.stringify(files)}`);
});

Then('the assistant is told that the file is outside the workspace', function (this: ScenarioWorld) {
    assert.ok(this.toolReply?.isError, JSON.stringify(this.toolReply));
    assert.match(this.toolReply.text, /hors du workspace/);
});

Then('the assistant is told that the definition must be submitted to be checked', function (this: ScenarioWorld) {
    assert.ok(this.toolReply?.isError, JSON.stringify(this.toolReply));
    assert.match(this.toolReply.text, /submit_agent_definition/);
});

Then('the assistant is told that the name {quoted} is taken', function (this: ScenarioWorld, name: string) {
    assert.ok(this.toolReply?.isError, JSON.stringify(this.toolReply));
    assert.ok(this.toolReply.text.includes(`« ${name} » est déjà pris`), this.toolReply.text);
});

Then('the assistant is offered the name {quoted}', function (this: ScenarioWorld, name: string) {
    assert.equal(this.toolReply?.content.suggestedName, name, JSON.stringify(this.toolReply));
});

When('Paul opens the workspace of the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    this.workspace = { agent, files: (await listWorkspaceFiles(agent)) ?? [] };
});

Then('the factory shows the file {quoted}', function (this: ScenarioWorld, path: string) {
    assert.ok(this.workspace?.files.includes(path), `workspace: ${JSON.stringify(this.workspace)}`);
});

Then('Paul reads the content of the file {quoted}', async function (this: ScenarioWorld, path: string) {
    assert.ok(this.workspace !== undefined, 'no workspace opened');
    assert.equal(await readWorkspaceFile(this.workspace.agent, path), contentOf(path));
});

// Whatever way the factory is asked to change the file, it refuses the method itself.
Then('the factory does not offer to change the file {quoted}', async function (this: ScenarioWorld, path: string) {
    assert.ok(this.workspace !== undefined, 'no workspace opened');
    assert.deepEqual(await tryToChangeWorkspaceFile(this.workspace.agent, path), [405, 405, 405, 405]);
    assert.equal(await readWorkspaceFile(this.workspace.agent, path), contentOf(path));
});

Then('the factory shows the content of the file {quoted} without Paul choosing it', async function (this: ScenarioWorld, path: string) {
    assert.ok(this.workspace !== undefined, 'no workspace opened');
    assert.equal(await readWorkspaceFile(this.workspace.agent, path), contentOf(path));
});

// The API only lists the files: how the page groups them is proven in the browser.
Then(/^the factory shows that the file "([^"]*)" (?:stays in the factory|is published with the agent)$/, function (this: ScenarioWorld, path: string) {
    assert.ok(this.workspace?.files.includes(path), `workspace: ${JSON.stringify(this.workspace)}`);
});

const hiddenNote = (note: string): string => `\n[note]: # (${note})\n`;

Given('the assistant has written the file {quoted} of the agent {quoted} with the hidden note {quoted}', async (path: string, agent: string, note: string) => {
    const reply = await writeWorkspaceFile(agent, path, `${contentOf(path)}${hiddenNote(note)}`);
    assert.equal(reply.content.status, 'written', reply.text);
});

Then('Paul reads the note {quoted} in the source of the file {quoted}', async function (this: ScenarioWorld, note: string, path: string) {
    assert.ok(this.workspace !== undefined, 'no workspace opened');
    assert.equal(await readWorkspaceFile(this.workspace.agent, path), `${contentOf(path)}${hiddenNote(note)}`);
});
