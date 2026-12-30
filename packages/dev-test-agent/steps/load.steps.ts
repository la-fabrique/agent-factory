import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listWorkspaceFiles, readWorkspaceFile } from './clients/factory.ts';
import { listBackupRepositories, loadAgentFrom } from './clients/factory-backups.ts';
import { addToBackupRepository, readBackupRepository } from './clients/git-host.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';
import { PUBLISHED_SKILL, SKILLED_SUPPORT_RH_YAML, skillPath } from './skills.steps.ts';
import { leaveAgentYaml, toolOf } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

type Files = Record<string, string | Buffer>;

export const NEED = '# Need\n\nAn agent that answers employees about leave.\n';
// The first bytes of a PNG image.
export const IMAGE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const PROPOSED_REPOSITORY = 'agents-backup';

const needWith = (text: string): string => `${NEED}\n${text}\n`;
const inFolder = (folder: string, files: Files): Files => Object.fromEntries(Object.entries(files).map(([path, content]) => [`${folder}/${path}`, content]));

/** The agent with its need and its definition, in a folder of the default branch. */
async function keep(repository: string, agent: string, folder: string, files: Files = {}): Promise<void> {
    await addToBackupRepository(repository, inFolder(folder, { 'need.md': NEED, [`${agent}.yaml`]: SUPPORT_RH_YAML, ...files }));
}

async function load(world: ScenarioWorld, from: { folder: string; repository?: string; branch?: string }): Promise<void> {
    const outcome = await loadAgentFrom({ repository: PROPOSED_REPOSITORY, ...from });
    world.loadings.push(outcome);
    if (outcome.status === 'loaded') return;
    // A scenario only says that Paul reads a reason: the report keeps which one.
    world.log(outcome.reason);
    world.receivesReply(outcome.reason);
}

function refusalOf(world: ScenarioWorld): string {
    const last = world.loadings.at(-1);
    assert.ok(last?.status === 'not-loaded' && /\S/.test(last.reason), JSON.stringify(world.loadings));
    return last.reason;
}

When('Paul opens the factory', async function (this: ScenarioWorld) {
    this.offeredRepositories = await listBackupRepositories();
});

Then('the factory offers to load an agent', function (this: ScenarioWorld) {
    assert.ok((this.offeredRepositories ?? []).length > 0, JSON.stringify(this.offeredRepositories));
});

Then('the factory does not offer to load an agent', function (this: ScenarioWorld) {
    assert.deepEqual(this.offeredRepositories, []);
});

Given(
    'the repository {quoted} holds the agent {quoted} in the folder {quoted} with its need and the skill {quoted}',
    async (repository: string, agent: string, folder: string, skill: string) => {
        await keep(repository, agent, folder, { [`${agent}.yaml`]: SKILLED_SUPPORT_RH_YAML, [skillPath(skill)]: PUBLISHED_SKILL });
    }
);

Given(
    'the repository {quoted} holds the agent {quoted} in the folder {quoted} whose skill {quoted} has the script {quoted}',
    async (repository: string, agent: string, folder: string, skill: string, script: string) => {
        await keep(repository, agent, folder, {
            [`${agent}.yaml`]: SKILLED_SUPPORT_RH_YAML,
            [skillPath(skill)]: PUBLISHED_SKILL,
            [skillPath(skill).replace('SKILL.md', script)]: '#!/bin/sh\ndate\n'
        });
    }
);

Given(
    'the repository {quoted} holds the agent {quoted} in the folder {quoted} that uses the tool {quoted}',
    async (repository: string, agent: string, folder: string, title: string) => {
        await keep(repository, agent, folder, { [`${agent}.yaml`]: leaveAgentYaml([toolOf(title).toolset]) });
    }
);

// No single file is too large: their sum is.
Given(
    'the repository {quoted} holds the agent {quoted} in the folder {quoted} with files of more than 1 MB in all',
    async (repository: string, agent: string, folder: string) => {
        const half = 'x'.repeat(513 * 1024);
        await keep(repository, agent, folder, { 'leave.md': half, 'sick-leave.md': `${half}\n` });
    }
);

Given('the repository {quoted} holds the folder {quoted} with a need and no definition', async (repository: string, folder: string) => {
    await addToBackupRepository(repository, inFolder(folder, { 'need.md': NEED }));
});

Given(
    'the need of the agent {quoted} mentions {quoted} only in the branch {quoted} of the repository {quoted}',
    async (agent: string, text: string, branch: string, repository: string) => {
        await addToBackupRepository(repository, inFolder(agent, { 'need.md': needWith(text) }), branch);
    }
);

When('{quoted} is added to the need of the agent {quoted} in the repository {quoted}', async (text: string, agent: string, repository: string) => {
    await addToBackupRepository(repository, inFolder(agent, { 'need.md': needWith(text) }));
});

When('Paul loads the agent from the folder {quoted} in the factory', async function (this: ScenarioWorld, folder: string) {
    await load(this, { folder });
});

When(
    'Paul loads the agent from the folder {quoted} of the repository {quoted} in the factory',
    async function (this: ScenarioWorld, folder: string, repository: string) {
        await load(this, { folder, repository });
    }
);

When(
    'Paul loads the agent from the folder {quoted} of the branch {quoted} in the factory',
    async function (this: ScenarioWorld, folder: string, branch: string) {
        await load(this, { folder, branch });
    }
);

Given('Paul has loaded the agent from the folder {quoted} in the factory', async function (this: ScenarioWorld, folder: string) {
    await load(this, { folder });
    assert.equal(this.loadings.at(-1)?.status, 'loaded', JSON.stringify(this.loadings));
});

Then('Paul sees why the agent is not loaded', function (this: ScenarioWorld) {
    refusalOf(this);
});

Then('Paul sees that a loaded agent holds 1 MB at most', function (this: ScenarioWorld) {
    assert.match(refusalOf(this), /1 Mo au plus/);
});

Then('Paul sees that the file {quoted} is left out', function (this: ScenarioWorld, path: string) {
    const last = this.loadings.at(-1);
    assert.ok(last?.status === 'loaded' && last.leftOut.includes(path), JSON.stringify(this.loadings));
});

Then('the need of the agent {quoted} does not mention {quoted}', async (agent: string, text: string) => {
    const need = await readWorkspaceFile(agent, 'need.md');
    assert.ok(need.includes('# Need') && !need.includes(text), `need.md: ${need}`);
});

Then('every file of the agent {quoted} is the one of the repository {quoted}', async (agent: string, repository: string) => {
    const { branches, defaultBranch } = await readBackupRepository(repository);
    const inRepository = Object.entries(branches[defaultBranch] ?? {}).filter(([path]) => path.startsWith(`${agent}/`));
    const kept = ((await listWorkspaceFiles(agent)) ?? []).map(async path => [`${agent}/${path}`, await readWorkspaceFile(agent, path)] as const);
    assert.ok(inRepository.length > 1, 'the repository does not hold the agent');
    assert.deepEqual(Object.fromEntries(await Promise.all(kept)), Object.fromEntries(inRepository));
});
