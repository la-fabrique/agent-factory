import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { listValidatedMcpServers, listWorkspaceFiles, readWorkspaceFile } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

// An agent name the assistant proposes, set apart by quotes as an LLM writes it: « support-rh », "support-rh", `support-rh`.
const PROPOSED_NAMES = /[«"“`']\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*[»"”`']/g;
const FILE_LINK = /https?:\/\/\S+\/agents\/[^\s?]+\?file=[^\s)>»"]+/g;

const AGENT_LINK = /https?:\/\/\S+\/agents\/([a-z0-9-]+)(?![^\s]*\?file=)/;

export function namesIn(reply: string): string[] {
    return [...reply.matchAll(PROPOSED_NAMES)].map(match => match[1] ?? '');
}

/** The link the assistant gave to a file of the agent's workspace, undefined when the reply has none. */
export function fileLinkIn(reply: string, path: string): URL | undefined {
    return [...reply.matchAll(FILE_LINK)].map(([link]) => new URL(link)).find(link => link.searchParams.get('file') === path);
}

// The link leads to the agent's workspace in the factory UI, the file it names open.
export async function openFileLink(world: ScenarioWorld, path: string): Promise<void> {
    const link = fileLinkIn(world.lastReply(), path);
    assert.ok(link !== undefined, `no link to ${path} in the reply: ${world.lastReply()}`);
    const agent = decodeURIComponent(link.pathname.split('/').at(-1) ?? '');
    world.workspace = { agent, files: (await listWorkspaceFiles(agent)) ?? [], file: path };
}

Then('the assistant proposes a name for the agent', function (this: ScenarioWorld) {
    assert.ok(namesIn(this.lastReply()).length > 0, `no name proposed: ${this.lastReply()}`);
});

Then('the assistant proposes another name for the agent', function (this: ScenarioWorld) {
    const others = namesIn(this.lastReply()).filter(name => name !== this.proposedName);
    assert.ok(others.length > 0, `no name other than "${this.proposedName}" proposed: ${this.lastReply()}`);
});

Then('the assistant asks Paul to check the need', function (this: ScenarioWorld) {
    assert.ok(fileLinkIn(this.lastReply(), 'need.md') !== undefined, `no link to need.md in the reply: ${this.lastReply()}`);
});

// The link to the need, or to the whole agent once it is loaded.
When('Paul opens the link the assistant gave him', async function (this: ScenarioWorld) {
    const reply = this.lastReply();
    if (fileLinkIn(reply, 'need.md') !== undefined) {
        await openFileLink(this, 'need.md');
        return;
    }
    const agent = AGENT_LINK.exec(reply)?.[1];
    assert.ok(agent !== undefined, `no link in the reply: ${reply}`);
    this.workspace = { agent, files: (await listWorkspaceFiles(agent)) ?? [] };
});

Then('the need of the agent {quoted} mentions {quoted}', async (agent: string, text: string) => {
    const need = await readWorkspaceFile(agent, 'need.md');
    assert.ok(need.includes(text), `need.md: ${need}`);
});

Then('the assistant offers no tool to Paul yet', async function (this: ScenarioWorld) {
    const offered = (await listValidatedMcpServers()).map(server => server.name).filter(name => this.lastReply().includes(name));
    assert.deepEqual(offered, [], this.lastReply());
});
