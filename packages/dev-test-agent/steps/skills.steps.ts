import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { fileLinkIn, openFileLink } from './check-the-build.steps.ts';
import { servedDeployment } from './clients/agent-deployer.ts';
import { listWorkspaceFiles, readWorkspaceFile, startAgent, writeWorkspaceFile } from './clients/factory.ts';
import { readVersion } from './clients/factory-database.ts';
import { expectReplies } from './clients/llm.ts';
import { prepareReadyAgent, publishPreparedAgent, SUPPORT_RH_YAML } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

const SKILLS_FOLDER = '.agents/skills/';
export const skillPath = (skill: string): string => `${SKILLS_FOLDER}${skill}/SKILL.md`;

// Paul names the skill himself: a real LLM would choose a name of its own.
const PROCEDURE =
    "Pour un congé maternité, l'agent doit suivre ces étapes : demander le certificat de grossesse, puis calculer les dates du congé à " +
    "partir de la date prévue d'accouchement, puis prévenir le service paie. J'appellerais ça « maternity-leave ».";
const STEPS_OF_THE_PROCEDURE = [/certificat/i, /accouchement/i, /paie/i];

// Docker Agent turns the skills of the workspace on with this line only.
const USES_ITS_SKILLS = /^ +skills: true$/m;
export const SKILLED_SUPPORT_RH_YAML = SUPPORT_RH_YAML.replace('    toolsets:\n', '    skills: true\n    toolsets:\n');

export const PUBLISHED_SKILL = `---
name: maternity-leave
description: How to handle a maternity leave. Use it when an employee asks about maternity leave.
---

1. Ask for the expected date of birth.
`;

async function explainTheProcedure(world: ScenarioWorld): Promise<void> {
    await expectReplies('offer-maternity-leave');
    await world.paulWrites(PROCEDURE);
}

async function agreeToTheSkill(world: ScenarioWorld): Promise<void> {
    await world.paulWrites("D'accord, écris ce skill.");
}

function assertOffered(world: ScenarioWorld, skill: string): void {
    const reply = world.lastReply();
    assert.ok(reply.includes(skill) && reply.includes('?'), `the skill "${skill}" is not offered: ${reply}`);
}

async function skillsOf(agent: string): Promise<string[]> {
    return ((await listWorkspaceFiles(agent)) ?? []).filter(path => path.startsWith(SKILLS_FOLDER));
}

async function assertHolds(agent: string, skill: string, expected: RegExp[]): Promise<void> {
    const content = await readWorkspaceFile(agent, skillPath(skill));
    for (const step of expected) assert.match(content, step);
}

async function prepareReadyAgentWithSkill(skill: string): Promise<void> {
    await startAgent('support-rh');
    const written = await writeWorkspaceFile('support-rh', skillPath(skill), PUBLISHED_SKILL);
    assert.equal(written.content.status, 'written', written.text);
    await prepareReadyAgent('support-rh', SKILLED_SUPPORT_RH_YAML);
}

When('Paul explains to the assistant how to handle a maternity leave', async function (this: ScenarioWorld) {
    await explainTheProcedure(this);
});

Then('the assistant offers Paul the skill {quoted}', function (this: ScenarioWorld, skill: string) {
    assertOffered(this, skill);
});

Given('the assistant has offered Paul the skill {quoted}', async function (this: ScenarioWorld, skill: string) {
    await explainTheProcedure(this);
    assertOffered(this, skill);
});

When('Paul agrees to the skill', async function (this: ScenarioWorld) {
    await agreeToTheSkill(this);
});

When('Paul declines the skill', async function (this: ScenarioWorld) {
    await expectReplies('decline-maternity-leave');
    await this.paulWrites("Non, n'en fais pas un skill.");
});

Given('the assistant has written the skill {quoted} of the agent {quoted}', async function (this: ScenarioWorld, skill: string, agent: string) {
    await explainTheProcedure(this);
    await agreeToTheSkill(this);
    assert.deepEqual(await skillsOf(agent), [skillPath(skill)], this.lastReply());
});

Then('the agent {quoted} has no skill', async (agent: string) => {
    assert.deepEqual(await skillsOf(agent), []);
});

// Docker Agent ignores a skill whose header does not name it.
Then('the agent {quoted} has the skill {quoted}', async (agent: string, skill: string) => {
    assert.deepEqual(await skillsOf(agent), [skillPath(skill)]);
    await assertHolds(agent, skill, [new RegExp(`^---\\nname: ${skill}\\ndescription: \\S`)]);
});

Then('the skill {quoted} of the agent {quoted} holds the steps Paul explained', async (skill: string, agent: string) => {
    await assertHolds(agent, skill, STEPS_OF_THE_PROCEDURE);
});

Then('the skill {quoted} of the agent {quoted} keeps its other steps', async (skill: string, agent: string) => {
    await assertHolds(agent, skill, STEPS_OF_THE_PROCEDURE);
});

Then('the skill {quoted} of the agent {quoted} mentions {quoted}', async (skill: string, agent: string, text: string) => {
    const content = await readWorkspaceFile(agent, skillPath(skill));
    assert.ok(content.includes(text), content);
});

When('Paul opens the link to the skill the assistant gave him', async function (this: ScenarioWorld) {
    await openFileLink(this, skillPath('maternity-leave'));
});

Then('the factory shows the skill {quoted}', async function (this: ScenarioWorld, skill: string) {
    assert.ok(this.workspace !== undefined, 'no workspace opened');
    assert.ok(this.workspace.files.includes(skillPath(skill)), JSON.stringify(this.workspace));
    assert.equal(this.workspace.file, skillPath(skill));
    await assertHolds(this.workspace.agent, skill, STEPS_OF_THE_PROCEDURE);
});

Then('the assistant asks Paul to check the skill', function (this: ScenarioWorld) {
    const reply = this.lastReply();
    assert.ok(fileLinkIn(reply, skillPath('maternity-leave')) !== undefined, `no link to the skill in the reply: ${reply}`);
});

When('Paul asks to add {quoted} to the skill {quoted}', async function (this: ScenarioWorld, step: string, skill: string) {
    await expectReplies(`add-seniority-to-${skill}`);
    await this.paulWrites(`Ajoute « ${step} » au skill ${skill}.`);
});

When('Paul agrees with the skill', async function (this: ScenarioWorld) {
    await this.paulWrites('Le skill me convient, termine la définition.');
});

Then('the definition of the HR support agent uses its skills', async () => {
    assert.match(await readWorkspaceFile('support-rh', 'support-rh.yaml'), USES_ITS_SKILLS);
});

Given('the HR support agent is ready and has the skill {quoted}', async (skill: string) => {
    await prepareReadyAgentWithSkill(skill);
});

Given('the HR support agent is published with the skill {quoted}', async function (this: ScenarioWorld, skill: string) {
    await prepareReadyAgentWithSkill(skill);
    await publishPreparedAgent(this, 'support-rh');
});

When('the assistant changes the skill {quoted} of the agent {quoted}', async function (this: ScenarioWorld, skill: string, agent: string) {
    const path = skillPath(skill);
    const reply = await writeWorkspaceFile(agent, path, `${PUBLISHED_SKILL}2. Check the seniority.\n`);
    assert.equal(reply.content.status, 'written', reply.text);
    this.changedSkill = { path, previous: PUBLISHED_SKILL };
});

// Read as the deployer reads it, in the version the factory asked it to run.
Then('the deployer gets the skill {quoted} with the definition of the agent {quoted}', async (skill: string, agent: string) => {
    const { package: version } = await servedDeployment(agent);
    assert.equal(await readVersion(version, skillPath(skill)), PUBLISHED_SKILL);
    assert.equal(await readVersion(version, `${agent}.yaml`), SKILLED_SUPPORT_RH_YAML);
});
