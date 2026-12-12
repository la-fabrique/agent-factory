import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { readAgentTools } from './clients/company-tools.ts';
import { findAgentState } from './clients/factory.ts';
import { expectReplies } from './clients/llm.ts';
import { agreeWithTheNeed } from './conversation.steps.ts';
import { offersToolRequest } from './request-a-tool.steps.ts';
import { LEAVE_AGENT, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

// What each person tells the assistant about the leave agent, up to the agreed need.
type LeaveAgentRequest = { person: string; description: string; answers: string };
const LEAVE_ANSWERS = 'Il sera utilisé par tous les salariés. Il lit le solde de congés dans le logiciel de paie, sans rien modifier.';
const PAUL_LEAVE: LeaveAgentRequest = {
    person: 'paul',
    // Named in the request, so that the real LLM proposes the name the definition is read under.
    description: `Je veux un agent qui répond aux salariés sur leurs congés, solde de congés compris. Appelle-le ${LEAVE_AGENT}.`,
    answers: LEAVE_ANSWERS
};
const JULIE_BALANCES: LeaveAgentRequest = {
    person: 'julie',
    description: 'Je veux un agent qui lit le solde de congés de chaque salarié',
    answers: LEAVE_ANSWERS
};
const PAUL_PAYROLL: LeaveAgentRequest = {
    person: 'paul',
    description: 'Je veux un agent qui donne aux salariés leur solde de congés et qui lit aussi les données de paie',
    answers: 'Il sera utilisé par les gestionnaires. Il lit le solde de congés et les données de paie, sans rien modifier.'
};

// The LLM mock offers what the factory lists for the person's team: the offer turn names each tool of that list.
async function askForTheLeaveAgent(world: ScenarioWorld, { person, description, answers }: LeaveAgentRequest, replies: string): Promise<void> {
    await expectReplies(replies);
    await agreeWithTheNeed(world, person, description, answers);
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Whatever the language of the reply, a tool is offered under its quoted title, its name or its description. The
// bare title is not enough: the reply may restate the creator's need in the same words ("the leave balances").
const offersTool = (reply: string, title: string): boolean => {
    const { name, description } = toolOf(title);
    const quotedTitle = new RegExp(`[«"“*\`]\\s*${escaped(title)}\\s*[»"”*\`]`, 'i');
    return quotedTitle.test(reply) || [name, description].some(text => reply.toLowerCase().includes(text.toLowerCase()));
};

// What each tool does, in the words of the IT or the assistant's own; the title alone does not say it.
const WHAT_IT_DOES: Record<string, RegExp> = { 'Leave balances': /(solde de congés|leave balance(?!s))/i };

// A question is a sentence ending with "?": a link's query string is not one.
const questionsOf = (text: string): string[] => text.match(/[^.?!\n]*\?(?=\s|$)/g) ?? [];
// Word boundaries by letter, not by \b: \b takes "é" for a non-word character and never matches after "clé".
const ACCESS = /(?<!\p{L})(clé|cle|key|token|jeton|mot de passe|password|secret|adresse|address|url)(?!\p{L})/iu;

const NAMES_A_TEAM = /(human-resources|ressources humaines|équipe RH|HR team|payroll-managers|gestionnaires de paie)/i;

When('Paul asks the assistant for an agent that answers employees about their leave', async function (this: ScenarioWorld) {
    await askForTheLeaveAgent(this, PAUL_LEAVE, 'offer-leave-balances');
});

When('Julie asks the assistant for an agent that reads the leave balances', async function (this: ScenarioWorld) {
    await askForTheLeaveAgent(this, JULIE_BALANCES, 'offer-a-request-for-leave-balances');
});

When('Paul asks the assistant for an agent that also reads the payroll data', async function (this: ScenarioWorld) {
    await askForTheLeaveAgent(this, PAUL_PAYROLL, 'offer-a-request-for-payroll-data');
});

Given('the assistant has offered the tool {quoted} for the leave agent', async function (this: ScenarioWorld, title: string) {
    await askForTheLeaveAgent(this, PAUL_LEAVE, `offer-${toolOf(title).name}`);
    assert.ok(offersTool(this.lastReply(), title), `"${title}" not offered: ${this.lastReply()}`);
});

When('Paul agrees with the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    await this.paulWrites(`Oui, utilise l'outil « ${title} ».`);
});

When('Paul declines the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    await expectReplies(`decline-${toolOf(title).name}`);
    await this.paulWrites(`Non, n'utilise pas l'outil « ${title} » : écris la définition sans.`);
});

Then('the assistant offers the tool {quoted} and tells Paul what it does', function (this: ScenarioWorld, title: string) {
    const reply = this.lastReply();
    const doesWhat = WHAT_IT_DOES[title] ?? new RegExp(escaped(toolOf(title).description), 'i');
    assert.ok(offersTool(reply, title) && doesWhat.test(reply), `"${title}" not offered with what it does: ${reply}`);
});

Then('the assistant does not offer the tool {quoted}', function (this: ScenarioWorld, title: string) {
    assert.ok(!offersTool(this.lastReply(), title), `"${title}" offered: ${this.lastReply()}`);
});

Then('the assistant proposes to {word} to request the tool', function (this: ScenarioWorld, _person: string) {
    assert.ok(offersToolRequest(this.lastReply()), `no tool request offered: ${this.lastReply()}`);
});

Then('the assistant tells Julie only that her team has no such tool', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    assert.match(reply, /(votre équipe|your team)/i);
    assert.match(reply, /(aucun|n'a pas|has no|does not have|no such)/i);
    assert.doesNotMatch(reply, NAMES_A_TEAM);
    assert.ok(!offersTool(reply, 'Leave balances'), `"Leave balances" named: ${reply}`);
});

Then('the definition of the leave agent uses the tool {quoted}', async (title: string) => {
    const { value } = await readAgentTools('paul', LEAVE_AGENT);
    assert.deepEqual(
        value.map(tool => tool.title),
        [title]
    );
});

Then('the definition of the leave agent uses no tool', async () => {
    assert.equal(await findAgentState(LEAVE_AGENT), 'draft');
    const { value } = await readAgentTools('paul', LEAVE_AGENT);
    assert.deepEqual(value, []);
});

Then('the assistant has asked Paul for no key and no address', function (this: ScenarioWorld) {
    const asked = this.conversationReplies()
        .flatMap(questionsOf)
        .filter(question => ACCESS.test(question));
    assert.deepEqual(asked, []);
});
