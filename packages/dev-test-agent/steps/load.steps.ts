import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { loadAgent } from './clients/factory.ts';
import { NEED } from './load-from-a-repository.steps.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';
import { PUBLISHED_SKILL, SKILLED_SUPPORT_RH_YAML, skillPath } from './skills.steps.ts';
import { leaveAgentYaml, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

const NEED_FILE = { 'need.md': NEED };

const definitionFileOf = (agent: string, yaml = SUPPORT_RH_YAML): Record<string, string> => ({ [`${agent}.yaml`]: yaml });

function assertRefusedWith(world: ScenarioWorld, reason: string): void {
    assert.ok(world.toolReply?.isError, JSON.stringify(world.toolReply));
    assert.ok(world.toolReply.text.includes(reason), world.toolReply.text);
}

When('the assistant loads the agent {quoted} with its need', async function (this: ScenarioWorld, agent: string) {
    this.toolReply = await loadAgent(agent, { ...NEED_FILE, ...definitionFileOf(agent) });
});

When('the assistant loads the agent {quoted} with its need and the skill {quoted}', async function (this: ScenarioWorld, agent: string, skill: string) {
    this.toolReply = await loadAgent(agent, { ...NEED_FILE, ...definitionFileOf(agent, SKILLED_SUPPORT_RH_YAML), [skillPath(skill)]: PUBLISHED_SKILL });
});

When(
    'the assistant loads the agent {quoted} whose skill {quoted} has the script {quoted}',
    async function (this: ScenarioWorld, agent: string, skill: string, script: string) {
        this.toolReply = await loadAgent(agent, {
            ...definitionFileOf(agent, SKILLED_SUPPORT_RH_YAML),
            [skillPath(skill)]: PUBLISHED_SKILL,
            [skillPath(skill).replace('SKILL.md', script)]: '#!/bin/sh\ndate\n'
        });
    }
);

When('the assistant loads the agent {quoted} that uses the tool {quoted}', async function (this: ScenarioWorld, agent: string, title: string) {
    this.toolReply = await loadAgent(agent, { ...NEED_FILE, ...definitionFileOf(agent, leaveAgentYaml([toolOf(title).toolset])) });
});

When('the assistant loads the agent {quoted} with its need and no definition', async function (this: ScenarioWorld, agent: string) {
    this.toolReply = await loadAgent(agent, NEED_FILE);
});

When('the assistant loads the agent {quoted} with the file {quoted}', async function (this: ScenarioWorld, agent: string, path: string) {
    this.toolReply = await loadAgent(agent, { ...definitionFileOf(agent), [path]: 'Answers about payroll.' });
});

// No single file is too large: their sum is.
When('the assistant loads the agent {quoted} with files of more than 100 KB in all', async function (this: ScenarioWorld, agent: string) {
    const half = 'x'.repeat(51 * 1024);
    this.toolReply = await loadAgent(agent, { ...definitionFileOf(agent), 'leave.md': half, 'sick-leave.md': half });
});

Then('the assistant is told that {quoted} cannot name an agent', function (this: ScenarioWorld, name: string) {
    assertRefusedWith(this, `nom d'agent invalide « ${name} »`);
});

Then("the assistant is told that Paul's team may not use the tool {quoted}", function (this: ScenarioWorld, title: string) {
    assertRefusedWith(this, `your team may not use the tool « ${title} »`);
});

Then('the assistant is told that the agent {quoted} has no definition', function (this: ScenarioWorld, agent: string) {
    assertRefusedWith(this, `l'agent « ${agent} » n'a pas de définition`);
});

Then('the assistant is told that a loaded agent holds 100 KB at most', function (this: ScenarioWorld) {
    assertRefusedWith(this, '100 Ko au plus');
});
