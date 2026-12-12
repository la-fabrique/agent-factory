import assert from 'node:assert/strict';
import { Given, When } from '@cucumber/cucumber';
import { findAgentState, listToolRequests, listWorkspaceFiles } from './clients/factory.ts';
import { expectReplies, imposeReplies } from './clients/llm.ts';
import { EVALUATION_TIMEOUT } from './evaluate.steps.ts';
import type { ScenarioWorld } from './world.ts';

const DESCRIPTION = 'Je veux un agent qui répond aux salariés sur les congés';
const ANSWERS =
    "Il sera utilisé par tous les salariés de l'entreprise. Il répond aux questions sur les congés (soldes, règles de pose, " +
    'congés exceptionnels) à partir du règlement RH, sans rien modifier ni valider de demande. Il répond en français.';
const FINISH = "C'est bon pour moi, termine la définition.";
const NAME_AGREED = 'Ce nom me convient.';
const NEED_AGREED = 'Le besoin me convient, tu peux continuer.';

// The LLM mock answers by turn, not by text: a message that changes the course of the conversation selects the
// replies the assistant gives to it.
const REPLIES_TO: Record<string, string> = {
    'Call it conges-rh': 'rename-conges-rh',
    'It must also answer about RTT': 'add-rtt-to-the-need',
    "If someone asks 'How many RTT days do I get?', it must say 10 days": 'record-the-rtt-example',
    "It should handle 'Can I carry over my RTT days?'": 'ask-what-the-answer-must-say',
    'RTT days are 10 per year, it is in the HR documents': 'fix-the-agent-for-rtt',
    'Make it pass': 'keep-the-rtt-example',
    'My mistake, the answer must say 12 days': 'correct-the-rtt-example'
};

// Payroll data is served by no validated MCP server: the assistant offers to request the tool, or adds the agent to the
// request when the factory already lists it, as the assistant sees it.
export const ASKS_FOR_PAYROLL = 'It must also give each employee their leave balance from the payroll';

async function repliesTo(text: string): Promise<string | undefined> {
    if (text !== ASKS_FOR_PAYROLL) return REPLIES_TO[text];
    const requested = (await listToolRequests()).some(tool => tool.name === 'donnees-paie');
    return requested ? 'join-donnees-paie' : 'offer-donnees-paie';
}

Given('Paul opens a conversation with the assistant', function (this: ScenarioWorld) {
    this.openConversation();
});

// What Paul writes may lead the assistant to have the agent evaluated.
When('Paul writes {quoted}', EVALUATION_TIMEOUT, async function (this: ScenarioWorld, text: string) {
    const replies = await repliesTo(text);
    if (replies !== undefined) await expectReplies(replies);
    await this.paulWrites(text);
});

Given('the assistant has proposed the name {quoted}', async function (this: ScenarioWorld, name: string) {
    await this.paulWrites(DESCRIPTION);
    assert.ok(this.lastReply().includes(name), `the assistant does not propose "${name}": ${this.lastReply()}`);
    this.proposedName = name;
});

When('Paul agrees to the name', async function (this: ScenarioWorld) {
    await this.paulWrites(NAME_AGREED);
});

Given('Paul has named the agent {quoted} with the assistant', async function (this: ScenarioWorld, name: string) {
    await this.paulWrites(DESCRIPTION);
    await this.paulWrites(`D'accord, appelle-le ${name}.`);
    assert.equal(await findAgentState(name), 'in-progress', this.lastReply());
});

Given('the assistant has written the need of the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await this.paulWrites(ANSWERS);
    assert.ok((await listWorkspaceFiles(agent))?.includes('need.md'), this.lastReply());
});

When('Paul agrees with the need', async function (this: ScenarioWorld) {
    await this.paulWrites(NEED_AGREED);
});

/** The person describes the agent, agrees to the name the assistant proposes, answers its questions and agrees with the need. */
export async function agreeWithTheNeed(world: ScenarioWorld, person: string, description: string, answers: string): Promise<void> {
    for (const text of [description, NAME_AGREED, answers, NEED_AGREED]) await world.writes(person, text);
}

export async function agreeWithTheNeedOfTheHrSupportAgent(world: ScenarioWorld): Promise<void> {
    await agreeWithTheNeed(world, 'paul', DESCRIPTION, ANSWERS);
}

Given('Paul has agreed with the need of the HR support agent', async function (this: ScenarioWorld) {
    await agreeWithTheNeedOfTheHrSupportAgent(this);
});

When("Paul answers all the assistant's questions", async function (this: ScenarioWorld) {
    await this.paulWrites(ANSWERS);
});

Given("Paul has answered all the assistant's questions about the HR support agent", async function (this: ScenarioWorld) {
    await expectReplies('recap-support-rh');
    await this.paulWrites(DESCRIPTION);
    await this.paulWrites(ANSWERS);
});

When('the assistant offers tools to Paul', async function (this: ScenarioWorld) {
    await expectReplies('propose-tools');
    await this.paulWrites("Quels outils proposes-tu à l'agent ?");
});

When('Paul asks to add the MCP server {quoted}', async function (this: ScenarioWorld, server: string) {
    await expectReplies(`refuse-${server}`);
    await this.paulWrites(`Ajoute aussi le serveur MCP ${server}.`);
});

export async function finishTheDefinition(world: ScenarioWorld): Promise<void> {
    await expectReplies('finish-with-rh-documents');
    await world.paulWrites(FINISH);
}

When('the assistant finishes the definition', async function (this: ScenarioWorld) {
    await finishTheDefinition(this);
});

When('the assistant finishes a definition that uses the MCP server {quoted}', async function (this: ScenarioWorld, server: string) {
    if ((await imposeReplies(`finish-with-${server}`)) === 'skipped') return 'skipped';
    await this.paulWrites(FINISH);
    return undefined;
});

When('the assistant finishes a definition that Docker Agent refuses', async function (this: ScenarioWorld) {
    if ((await imposeReplies('finish-refused-by-docker-agent')) === 'skipped') return 'skipped';
    await this.paulWrites(FINISH);
    return undefined;
});
