import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { listWorkspaceFiles, readWorkspaceFile } from './clients/factory.ts';
import { askDestination, backUpAgent, configureBackupRepository, listBackupRepositories, readAllShownOfBackups } from './clients/factory-backups.ts';
import {
    addToBackupRepository,
    type BackupRepository,
    backupRepositoryAddress,
    changeBackupRepositoryToken,
    mergePullRequest,
    readBackupRepository,
    silenceBackupRepository
} from './clients/git-host.ts';
import { accessTo, configureRepository, moveRepository, withdrawEveryRepository, withdrawRepository } from './clients/platform-admin.ts';
import { IMAGE, NEED } from './load.steps.ts';
import { SUPPORT_RH_YAML } from './publish.steps.ts';
import type { ScenarioWorld } from './world.ts';

const branchOf = (agent: string): string => `backup/${agent}`;
const definitionOf = (agent: string): string => `${agent}.yaml`;
const holdsAgent = (files: Record<string, string>, agent: string): boolean =>
    Object.keys(files).some(path => path.split('/').some(part => part === agent || part === definitionOf(agent)));

/** The first repository offered, as the factory proposes it to Paul; one that nobody configured when there is none. */
async function proposedRepository(world: ScenarioWorld): Promise<string> {
    world.backupRepository = (await listBackupRepositories())[0] ?? 'agents-backup';
    return world.backupRepository;
}

async function backUp(world: ScenarioWorld, agent: string, to: { repository: string; folder?: string }): Promise<void> {
    world.backupRepository = to.repository;
    const outcome = await backUpAgent(agent, to);
    world.backups.push(outcome);
    // A scenario only says that Paul reads a reason: the report keeps which one.
    if (outcome.status === 'not-done') world.log(outcome.reason);
}

async function hasBackedUp(world: ScenarioWorld, agent: string, to: { repository: string; folder?: string }): Promise<void> {
    await backUp(world, agent, to);
    assert.equal(world.backups.at(-1)?.status, 'backed-up', JSON.stringify(world.backups));
}

async function askToBackUp(world: ScenarioWorld, agent: string): Promise<void> {
    world.backupDestination = await askDestination(agent, await proposedRepository(world));
}

/** The files a person of the company finds: those of the branch of the backup, or else of the default branch. */
async function backupFiles(world: ScenarioWorld, agent: string): Promise<Record<string, string>> {
    const { branches, defaultBranch } = await readBackupRepository(world.backupRepository);
    return branches[branchOf(agent)] ?? branches[defaultBranch] ?? {};
}

const pullRequestsFor = ({ pullRequests }: BackupRepository, agent: string) => pullRequests.filter(({ head }) => head.ref === branchOf(agent));

function lastPullRequest(world: ScenarioWorld): string | undefined {
    const last = world.backups.at(-1);
    return last?.status === 'backed-up' ? last.pullRequest : undefined;
}

async function assertLeadsToTheOpenPullRequest(world: ScenarioWorld, agent: string): Promise<void> {
    const open = pullRequestsFor(await readBackupRepository(world.backupRepository), agent).filter(({ state }) => state === 'open');
    assert.equal(open.length, 1, JSON.stringify(open));
    assert.equal(lastPullRequest(world), open[0]?.html_url, JSON.stringify(world.backups));
}

Given('a platform administrator has configured the repository {quoted} for the backups', configureRepository);

When('a platform administrator configures the repository {quoted} for the backups', configureRepository);

When('a platform administrator withdraws the repository {quoted} of the backups', withdrawRepository);

Given('a platform administrator has configured no repository for the backups', withdrawEveryRepository);

Given('a platform administrator has given the repository {quoted} the address of {quoted}, without entering its access again', moveRepository);

When(/^(Paul|Jean) configures the repository "([^"]+)" for the backups$/, async function (this: ScenarioWorld, person: string, repository: string) {
    this.configurationRefusal = await configureBackupRepository(person.toLowerCase(), repository, backupRepositoryAddress(repository));
});

Then(/^(?:Paul|Jean) is told that only a platform administrator configures a repository$/, async function (this: ScenarioWorld) {
    assert.match(this.configurationRefusal ?? '', /seul un administrateur de la plateforme/);
    assert.deepEqual(await listBackupRepositories(), ['agents-backup']);
});

Then('the factory offers Paul the repositories {quoted} and {quoted} to back up the agent {quoted}', async (first: string, second: string, agent: string) => {
    assert.deepEqual((await listBackupRepositories()).sort(), [first, second].sort());
    for (const repository of [first, second]) assert.equal((await askDestination(agent, repository)).repository, repository);
});

Then('the factory does not offer Paul the repository {quoted} to back up the agent {quoted}', async (repository: string, agent: string) => {
    assert.ok(!(await listBackupRepositories()).includes(repository));
    assert.equal((await backUpAgent(agent, { repository })).status, 'not-done');
});

Then('the factory offers to back up the agent {quoted}', async (agent: string) => {
    const [repository = ''] = await listBackupRepositories();
    assert.equal((await askDestination(agent, repository)).repository, repository);
});

Then('the factory does not offer to back up the agent {quoted}', async (_agent: string) => {
    assert.deepEqual(await listBackupRepositories(), []);
});

When('Paul backs up the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    await backUp(this, agent, { repository: await proposedRepository(this) });
});

When('Paul backs up the agent {quoted} to the repository {quoted} in the factory', async function (this: ScenarioWorld, agent: string, repository: string) {
    await backUp(this, agent, { repository });
});

When('Paul backs up the agent {quoted} to the folder {quoted} in the factory', async function (this: ScenarioWorld, agent: string, folder: string) {
    await backUp(this, agent, { repository: await proposedRepository(this), folder });
});

Given('Paul has backed up the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    await hasBackedUp(this, agent, { repository: await proposedRepository(this) });
});

Given('Paul has backed up the agent {quoted} to the folder {quoted} in the factory', async function (this: ScenarioWorld, agent: string, folder: string) {
    await hasBackedUp(this, agent, { repository: await proposedRepository(this), folder });
});

When('Paul asks to back up the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    await askToBackUp(this, agent);
});

Given('Paul has asked to back up the agent {quoted} in the factory', async function (this: ScenarioWorld, agent: string) {
    await askToBackUp(this, agent);
});

// The factory copies only what Paul confirms: giving up asks it for nothing.
When('Paul does not confirm the backup', () => undefined);

Then('Paul sees why the agent is not backed up', function (this: ScenarioWorld) {
    const last = this.backups.at(-1);
    assert.ok(last?.status === 'not-done' && /\S/.test(last.reason), JSON.stringify(this.backups));
});

Then('Paul sees that the backup of the agent {quoted} is up to date', function (this: ScenarioWorld, _agent: string) {
    assert.equal(this.backups.at(-1)?.status, 'up-to-date', JSON.stringify(this.backups));
});

Then(
    'the factory asks Paul to confirm the repository {quoted}, the folder {quoted} and the branch {quoted}',
    function (this: ScenarioWorld, repository: string, folder: string, branch: string) {
        const { isFolderFixed: _, ...asked } = this.backupDestination ?? { isFolderFixed: false };
        assert.deepEqual(asked, { repository, folder, branch });
    }
);

Then('the factory does not offer to change the folder', function (this: ScenarioWorld) {
    assert.equal(this.backupDestination?.isFolderFixed, true);
});

Given('the repository {quoted} holds the agent {quoted} in the folder {quoted}', async (repository: string, agent: string, folder: string) => {
    await addToBackupRepository(repository, {
        [`${folder}/need.md`]: NEED,
        [`${folder}/${definitionOf(agent)}`]: SUPPORT_RH_YAML.replace('congés', 'absences'),
        [`${folder}/former-notes.md`]: '# Notes the factory does not have\n'
    });
});

Given('the repository {quoted} holds the image {quoted}', async (repository: string, path: string) => {
    await addToBackupRepository(repository, { [path]: IMAGE });
});

Given('the repository {quoted} holds the catalog {quoted}, which defines no agent', async (repository: string, path: string) => {
    await addToBackupRepository(repository, { [path]: 'apiVersion: backstage.io/v1alpha1\nkind: Component\n' });
});

Then('the repository {quoted} holds the backup of the agent {quoted}', async (repository: string, agent: string) => {
    const { branches } = await readBackupRepository(repository);
    assert.ok(holdsAgent(branches[branchOf(agent)] ?? {}, agent), Object.keys(branches).join(', '));
});

Then('the repository {quoted} holds no backup of the agent {quoted}', async (repository: string, agent: string) => {
    const { branches, pullRequests } = await readBackupRepository(repository);
    assert.ok(!Object.values(branches).some(files => holdsAgent(files, agent)), Object.keys(branches).join(', '));
    assert.deepEqual(pullRequests, []);
});

Then('the repository {quoted} holds the agent {quoted} on the branch {quoted}', async (repository: string, agent: string, branch: string) => {
    const { branches } = await readBackupRepository(repository);
    assert.ok(holdsAgent(branches[branch] ?? {}, agent), Object.keys(branches).join(', '));
});

Then('the default branch of the repository {quoted} does not hold the agent {quoted}', async (repository: string, agent: string) => {
    const { branches, defaultBranch } = await readBackupRepository(repository);
    assert.ok(!holdsAgent(branches[defaultBranch] ?? {}, agent));
});

Then('the backup of the agent {quoted} holds the file {quoted}', async function (this: ScenarioWorld, agent: string, path: string) {
    const files = await backupFiles(this, agent);
    assert.ok(path in files, Object.keys(files).join(', '));
});

Then('the backup of the agent {quoted} does not hold the file {quoted}', async function (this: ScenarioWorld, agent: string, path: string) {
    const files = await backupFiles(this, agent);
    assert.ok(!(path in files), Object.keys(files).join(', '));
});

Then('the backup of the agent {quoted} holds no file of the agent {quoted}', async function (this: ScenarioWorld, agent: string, other: string) {
    const files = await backupFiles(this, agent);
    assert.ok(holdsAgent(files, agent) && !holdsAgent(files, other), Object.keys(files).join(', '));
});

Then('every file of the backup of the agent {quoted} is the one of the factory', async function (this: ScenarioWorld, agent: string) {
    const files = Object.entries(await backupFiles(this, agent));
    const folder = files.find(([path]) => path.endsWith(`/${definitionOf(agent)}`))?.[0].slice(0, -definitionOf(agent).length);
    assert.ok(folder !== undefined, 'the backup holds no definition');
    const backedUp = files.filter(([path]) => path.startsWith(folder)).map(([path, content]) => [path.slice(folder.length), content] as const);
    const kept = ((await listWorkspaceFiles(agent)) ?? []).map(async path => [path, await readWorkspaceFile(agent, path)] as const);
    assert.deepEqual(Object.fromEntries(backedUp), Object.fromEntries(await Promise.all(kept)));
});

Then('the factory gives Paul a link to the pull request of the backup of the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await assertLeadsToTheOpenPullRequest(this, agent);
});

Then('the factory gives Paul a link to a new pull request of the backup of the agent {quoted}', async function (this: ScenarioWorld, agent: string) {
    await assertLeadsToTheOpenPullRequest(this, agent);
    const [first] = this.backups;
    assert.ok(first?.status === 'backed-up' && first.pullRequest !== lastPullRequest(this), JSON.stringify(this.backups));
});

Then('the repository {quoted} has one pull request for the agent {quoted}', async (repository: string, agent: string) => {
    assert.equal(pullRequestsFor(await readBackupRepository(repository), agent).length, 1);
});

Then('the repository {quoted} has no pull request for the agent {quoted}', async (repository: string, agent: string) => {
    assert.deepEqual(pullRequestsFor(await readBackupRepository(repository), agent), []);
});

Given('the pull request of the backup of the agent {quoted} has been merged', async function (this: ScenarioWorld, agent: string) {
    await mergePullRequest(this.backupRepository, branchOf(agent));
});

Given('the pull request of the backup of the agent {quoted} has been merged and its branch deleted', async function (this: ScenarioWorld, agent: string) {
    await mergePullRequest(this.backupRepository, branchOf(agent), true);
});

Given('the repository {quoted} does not respond', silenceBackupRepository);

Given('the repository {quoted} refuses the access the platform administrator entered', changeBackupRepositoryToken);

Then('nothing the factory shows holds the access of the repository {quoted}', async function (this: ScenarioWorld, repository: string) {
    for (const shown of await readAllShownOfBackups('support-rh', repository)) assert.ok(!shown.includes(accessTo(repository)), shown);
    assert.ok(!JSON.stringify([this.backups, this.loadings]).includes(accessTo(repository)));
});
