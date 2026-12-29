import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { folderOf } from '../src/modules/backups/domain/backup-folder.ts';
import { blobIdOf, commitMessageOf, heldFolderOf, planBackup, type RepositoryState } from '../src/modules/backups/domain/backup-plan.ts';
import { repositoryOf } from '../src/modules/backups/domain/backup-repository.ts';

const DEFINITION = 'support-rh.yaml';
const agent = { definition: DEFINITION, files: new Map([[DEFINITION, 'v1']]) };

const filesOf = (files: Record<string, string>) => new Map(Object.entries(files).map(([path, content]) => [path, blobIdOf(content)]));
const stateOf = (onDefault: Record<string, string>, onBackup?: Record<string, string>, pullRequest?: string, message = ''): RepositoryState => ({
    defaultBranch: { name: 'main', commit: 'main-1', tree: 'main-tree', files: filesOf(onDefault) },
    ...(onBackup === undefined ? {} : { backupBranch: { commit: 'backup-1', tree: 'backup-tree', message, files: filesOf(onBackup) } }),
    pullRequest
});
const refusalOf = (state: RepositoryState, folder: string): string => {
    const plan = planBackup(state, folder, agent);
    return plan.status === 'refused' ? plan.reason : assert.fail(`not refused: ${plan.status}`);
};

describe('the folder of a backup', () => {
    it('is a folder inside the repository', () => {
        assert.deepEqual(folderOf('agents/hr/support-rh/'), { ok: true, folder: 'agents/hr/support-rh' });
        for (const outside of [
            '',
            '/',
            ' ',
            '../support-rh',
            'agents/../../x',
            'agents/../x',
            '/agents',
            './x',
            'a//b',
            'a\\b',
            '.git',
            'a/.GIT/hooks',
            'a\nb'
        ])
            assert.equal(folderOf(outside).ok, false, JSON.stringify(outside));
        assert.equal(folderOf('é'.repeat(200)).ok, false);
    });

    it('is refused when it is the folder of another agent, inside it or around it', () => {
        const state = stateOf({ 'agents/notes/notes.yaml': 'n', 'README.md': 'r' });
        for (const folder of ['agents/notes', 'agents/notes/support-rh', 'agents']) assert.match(refusalOf(state, folder), /l'agent « notes »/);
        assert.equal(planBackup(state, 'agents/support-rh', agent).status, 'planned');
    });

    it('is refused when it holds anything, or when a file is in the way', () => {
        const state = stateOf({ 'docs/guide.md': 'g', LICENSE: 'l' });
        assert.match(refusalOf(state, 'docs'), /d'autres fichiers/);
        for (const folder of ['LICENSE', 'LICENSE/support-rh']) assert.match(refusalOf(state, folder), /« LICENSE » est un fichier/);
    });

    it('may be beside a file of the root that only looks like a definition', () => {
        assert.equal(planBackup(stateOf({ 'mkdocs.yaml': 'm' }), 'support-rh', agent).status, 'planned');
    });
});

describe('the folder where a repository holds the agent', () => {
    it('is the one of its definition, on the default branch or on its backup branch', () => {
        assert.deepEqual(heldFolderOf(stateOf({ 'README.md': 'r' }), DEFINITION), { ok: true, folder: undefined });
        assert.deepEqual(heldFolderOf(stateOf({ 'agents/hr/support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: 'agents/hr' });
        assert.deepEqual(heldFolderOf(stateOf({}, { 'hr/support-rh.yaml': 'v' }, 'pr'), DEFINITION), { ok: true, folder: 'hr' });
        assert.deepEqual(heldFolderOf(stateOf({}, { 'hr/support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: 'hr' });
    });

    it('is not told by another agent whose name ends the same way', () => {
        assert.deepEqual(heldFolderOf(stateOf({ 'x/new-support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: undefined });
    });

    it('is the one of the default branch once the pull request is merged and the folder moved', () => {
        const [moved, before] = [{ 'new/support-rh.yaml': 'v' }, { 'old/support-rh.yaml': 'v' }];
        assert.deepEqual(heldFolderOf(stateOf(moved, before), DEFINITION), { ok: true, folder: 'new' });
        assert.match(JSON.stringify(heldFolderOf(stateOf(moved, before, 'pr'), DEFINITION)), /plusieurs dossiers/);
    });

    it('is refused when there are two, or when it is the root', () => {
        assert.match(JSON.stringify(heldFolderOf(stateOf({ 'a/support-rh.yaml': 'v', 'b/support-rh.yaml': 'v' }), DEFINITION)), /plusieurs dossiers/);
        assert.match(JSON.stringify(heldFolderOf(stateOf({ 'support-rh.yaml': 'v' }), DEFINITION)), /racine/);
    });

    it('is the outer one when the agent keeps a copy of its definition', () => {
        assert.deepEqual(heldFolderOf(stateOf({ 'a/support-rh.yaml': 'v', 'a/old/support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: 'a' });
    });
});

describe('an agent still being described, without a definition', () => {
    const message = commitMessageOf('Back up', 'hr/x');
    const described = { definition: 'x.yaml', files: new Map([['need.md', 'v2']]) };
    const own = { 'hr/x/need.md': 'v1' };

    it('is backed up again to the folder its branch records, merged or not', () => {
        for (const state of [stateOf({}, own, 'pr', message), stateOf(own, own, undefined, message)]) {
            assert.deepEqual(heldFolderOf(state, 'x.yaml'), { ok: true, folder: 'hr/x' });
            assert.equal(planBackup(state, 'hr/x', described).status, 'planned');
        }
    });

    it('does not take the files others added to that folder', () => {
        const plan = planBackup(stateOf({ ...own, 'hr/x/guide.md': 'g' }, own, undefined, message), 'hr/x', described);
        assert.equal(plan.status, 'refused');
    });

    it('ignores a recorded folder that leaves the repository', () => {
        assert.deepEqual(heldFolderOf(stateOf({}, own, 'pr', commitMessageOf('Back up', '../x')), 'x.yaml'), { ok: true, folder: undefined });
    });
});

describe('the commit of a backup', () => {
    it('makes the folder equal to the workspace and leaves the rest', () => {
        const state = stateOf({ 'README.md': 'r', 'hr/support-rh.yaml': 'v0', 'hr/old.md': 'o' });
        assert.deepEqual(planBackup(state, 'hr', agent), {
            status: 'planned',
            commit: { baseTree: 'main-tree', parents: ['main-1'], changes: { written: new Map([['hr/support-rh.yaml', 'v1']]), removed: ['hr/old.md'] } }
        });
    });

    it('never removes the definition of another agent kept in the same folder', () => {
        assert.match(refusalOf(stateOf({ 'agents/support-rh.yaml': 'v0', 'agents/notes.yaml': 'n' }), 'agents'), /aussi l'agent « notes »/);
    });

    it('follows the backup branch while its pull request is open', () => {
        const plan = planBackup(stateOf({}, { 'hr/support-rh.yaml': 'v0' }, 'pr'), 'hr', agent);
        assert.ok(plan.status === 'planned');
        assert.deepEqual([plan.commit.baseTree, plan.commit.parents], ['backup-tree', ['backup-1']]);
    });

    it('takes in the default branch once the pull request is merged or closed', () => {
        const plan = planBackup(stateOf({ 'hr/support-rh.yaml': 'v0' }, { 'hr/support-rh.yaml': 'v0' }), 'hr', agent);
        assert.ok(plan.status === 'planned');
        assert.deepEqual([plan.commit.baseTree, plan.commit.parents], ['main-tree', ['backup-1', 'main-1']]);
    });

    it('is not made when nothing changes', () => {
        const same = { 'hr/support-rh.yaml': 'v1' };
        for (const state of [stateOf(same), stateOf({}, same, 'pr'), stateOf(same, same)]) assert.equal(planBackup(state, 'hr', agent).status, 'up-to-date');
    });

    it('compares the files by the id git gives them', () => {
        assert.equal(blobIdOf('hello\n'), 'ce013625030ba8dba906f756967f9e9ca394464a');
    });
});

describe('a repository a platform administrator declares', () => {
    it('is kept by the address of its page', () => {
        for (const address of ['https://github.com/acme/hr-agents', 'https://github.com/acme/hr-agents.git', ' https://github.com/acme/hr-agents/ '])
            assert.deepEqual(repositoryOf('hr-agents', { host: 'github', address }), {
                ok: true,
                repository: { name: 'hr-agents', host: 'github', address: 'https://github.com/acme/hr-agents' }
            });
    });

    it('is refused with an unusable name, host or address', () => {
        const address = 'https://github.com/acme/hr-agents';
        const reasonOf = (name: string, declared: { host: string; address: string }): string => {
            const outcome = repositoryOf(name, declared);
            return outcome.ok ? assert.fail(`not refused: ${name}`) : outcome.reason;
        };
        assert.match(reasonOf('../hr', { host: 'github', address }), /nom de dépôt invalide/);
        assert.match(reasonOf('hr', { host: 'svn', address }), /hébergeur git inconnu/);
        for (const wrong of [
            'http://github.com/acme/hr',
            'https://user:secret@github.com/acme/hr',
            'https://github.com/acme',
            'https://github.com/a/b/c',
            `${address}?x=1`
        ])
            assert.match(reasonOf('hr', { host: 'github', address: wrong }), /adresse de dépôt invalide/, wrong);
    });
});
