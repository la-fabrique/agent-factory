import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { listValidatedMcpServers, listWorkspaceFiles, readWorkspaceFile } from './clients/factory.ts';
import type { ScenarioWorld } from './world.ts';

// An agent name the assistant proposes, set apart by quotes as an LLM writes it: « support-rh », "support-rh", `support-rh`.
const PROPOSED_NAMES = /[«"“`']\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*[»"”`']/g;
const FILE_LINK = /https?:\/\/\S+\/agents\/[^\s?]+\?file=[^\s)>»"]+/;

export function namesIn(reply: string): string[] {
    return [...reply.matchAll(PROPOSED_NAMES)].map(match => match[1] ?? '');
}

function needLinkIn(reply: string): URL | undefined {
    const link = FILE_LINK.exec(reply)?.[0];
    if (link === undefined) return undefined;
    const url = new URL(link);
    return url.searchParams.get('file') === 'need.md' ? url : undefined;
}

Then('the assistant proposes a name for the agent', function (this: ScenarioWorld) {
    assert.ok(namesIn(this.lastReply()).length > 0, `no name proposed: ${this.lastReply()}`);
});

Then('the assistant proposes another name for the agent', function (this: ScenarioWorld) {
    const others = namesIn(this.lastReply()).filter(name => name !== this.proposedName);
    assert.ok(others.length > 0, `no name other than "${this.proposedName}" proposed: ${this.lastReply()}`);
});

Then('the assistant asks Paul to check the need', function (this: ScenarioWorld) {
    assert.ok(needLinkIn(this.lastReply()) !== undefined, `no link to need.md in the reply: ${this.lastReply()}`);
});

// The link leads to the agent's workspace in the factory UI, the file it names open.
When('Paul opens the link the assistant gave him', async function (this: ScenarioWorld) {
    const link = needLinkIn(this.lastReply());
    assert.ok(link !== undefined, `no link to need.md in the reply: ${this.lastReply()}`);
    const agent = decodeURIComponent(link.pathname.split('/').at(-1) ?? '');
    this.workspace = { agent, files: (await listWorkspaceFiles(agent)) ?? [], file: link.searchParams.get('file') ?? undefined };
});

Then('the need of the agent {quoted} mentions {quoted}', async (agent: string, text: string) => {
    const need = await readWorkspaceFile(agent, 'need.md');
    assert.ok(need.includes(text), `need.md: ${need}`);
});

Then('the assistant offers no tool to Paul yet', async function (this: ScenarioWorld) {
    const offered = (await listValidatedMcpServers()).map(server => server.name).filter(name => this.lastReply().includes(name));
    assert.deepEqual(offered, [], this.lastReply());
});
