import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ExaminedFiles } from '../src/modules/backups/domain/backup-folder.ts';
import { folderOf } from '../src/modules/backups/domain/backup-folder.ts';
import {
    blobIdOf,
    definitionsToExamine,
    type ExaminedRepository,
    filesToExamine,
    heldFolderOf,
    type PullRequest,
    planBackup,
    recordingFolder
} from '../src/modules/backups/domain/backup-plan.ts';
import { repositoryOf } from '../src/modules/backups/domain/backup-repository.ts';

const DEFINITION = 'support-rh.yaml';
const agent = { definition: DEFINITION, files: new Map([[DEFINITION, 'v1']]) };

const filesOf = (files: Record<string, string>) => new Map(Object.entries(files).map(([path, content]) => [path, blobIdOf(content)]));
const NO_LINK: ReadonlySet<string> = new Set();
const pullRequestOf = (state: PullRequest['state'], body = ''): PullRequest => ({ url: 'pr', state, body });
/** Every file named like the definition of an agent to back up is one, unless told otherwise. */
const definitionsIn = (...branches: Record<string, string>[]): Set<string> =>
    new Set(
        branches.flatMap(files => Object.entries(files).filter(([path]) => /(^|\/)(support-rh|x)\.yaml$/.test(path))).map(([, content]) => blobIdOf(content))
    );
const stateOf = (onDefault: Record<string, string>, onBackup?: Record<string, string>, pullRequest?: 'pr', message = ''): ExaminedRepository => ({
    definitions: definitionsIn(onDefault, onBackup ?? {}),
    defaultBranch: { name: 'main', commit: 'main-1', tree: 'main-tree', files: filesOf(onDefault), links: NO_LINK },
    ...(onBackup === undefined ? {} : { backupBranch: { commit: 'backup-1', tree: 'backup-tree', message, files: filesOf(onBackup), links: NO_LINK } }),
    ...(pullRequest === undefined ? {} : { pullRequest: pullRequestOf('open') })
});
type Agent = Parameters<typeof planBackup>[2];
/** Plans with every file to examine read: a definition when it is named like one, unless told otherwise. */
function planOf(state: ExaminedRepository, folder: string, toBackUp: Agent, read: Record<string, 'agent' | 'text' | 'other'> = {}) {
    const examined: ExaminedFiles = new Map(
        filesToExamine(state, folder, toBackUp).map(({ path }) => [path, read[path] ?? (/\/[a-z0-9-]+\.yaml$/.test(`/${path}`) ? 'agent' : 'text')])
    );
    return planBackup(state, folder, toBackUp, examined);
}
const refusalOf = (state: ExaminedRepository, folder: string): string => {
    const plan = planOf(state, folder, agent);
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
        assert.equal(planOf(state, 'agents/support-rh', agent).status, 'planned');
    });

    it('is refused when it holds anything, or when a file is in the way', () => {
        const state = stateOf({ 'docs/guide.md': 'g', LICENSE: 'l' });
        assert.match(refusalOf(state, 'docs'), /d'autres fichiers/);
        for (const folder of ['LICENSE', 'LICENSE/support-rh']) assert.match(refusalOf(state, folder), /« LICENSE » est un fichier/);
    });

    it('is not the one of another agent for a YAML file that defines none', () => {
        const state = stateOf({ 'agents/catalog-info.yaml': 'c', 'agents/support-rh/evals/cases.yaml': 'e', 'agents/support-rh/support-rh.yaml': 'v0' });
        const read = { 'agents/catalog-info.yaml': 'text', 'agents/support-rh/evals/cases.yaml': 'text' } as const;
        assert.equal(planOf(stateOf({ 'agents/catalog-info.yaml': 'c' }), 'agents/support-rh', agent, read).status, 'planned');
        const again = planOf(state, 'agents/support-rh', agent, read);
        assert.ok(again.status === 'planned');
        assert.deepEqual(again.commit.changes.removed, ['agents/support-rh/evals/cases.yaml']);
    });

    it('reads only the files that may keep it from being taken, or that a backup would remove', () => {
        const state = stateOf({ 'README.md': 'r', 'agents/team.yaml': 't', 'agents/hr/old.md': 'o', 'other/x.yaml': 'x', 'agents/hr/sub/a.yaml': 'a' });
        assert.deepEqual(
            filesToExamine(state, 'agents/hr', agent)
                .map(({ path }) => path)
                .sort(),
            ['agents/hr/sub/a.yaml', 'agents/team.yaml']
        );
        const own = stateOf({ 'agents/team.yaml': 't', 'agents/hr/support-rh.yaml': 'v1', 'agents/hr/old.md': 'o' });
        assert.deepEqual(filesToExamine(own, 'agents/hr', agent), [{ path: 'agents/hr/old.md', id: blobIdOf('o') }]);
    });

    it('may be beside a file of the root that only looks like a definition', () => {
        assert.equal(planOf(stateOf({ 'mkdocs.yaml': 'm' }), 'support-rh', agent).status, 'planned');
    });
});

describe('the folder where a repository holds the agent', () => {
    it('is the one of its definition, on the default branch or on its backup branch', () => {
        assert.deepEqual(heldFolderOf(stateOf({ 'README.md': 'r' }), DEFINITION), { ok: true, folder: undefined });
        assert.deepEqual(heldFolderOf(stateOf({ 'agents/hr/support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: 'agents/hr' });
        assert.deepEqual(heldFolderOf(stateOf({}, { 'hr/support-rh.yaml': 'v' }, 'pr'), DEFINITION), { ok: true, folder: 'hr' });
        assert.deepEqual(heldFolderOf(stateOf({}, { 'hr/support-rh.yaml': 'v' }), DEFINITION), { ok: true, folder: 'hr' });
    });

    it('is not the one of a file that bears the name of its definition and holds something else', () => {
        const cases = { ...stateOf({ 'evals/support-rh.yaml': 'cases', 'evals/other.md': 'o' }), definitions: new Set<string>() };
        assert.deepEqual(definitionsToExamine(cases, DEFINITION), [blobIdOf('cases')]);
        assert.deepEqual(heldFolderOf(cases, DEFINITION), { ok: true, folder: undefined });
        const taken = planOf(cases, 'evals', agent, { 'evals/support-rh.yaml': 'text' });
        assert.match(JSON.stringify(taken), /refused.*d'autres fichiers/);
        const both = { ...stateOf({ 'evals/support-rh.yaml': 'cases', 'hr/support-rh.yaml': 'v0', 'hr/old.md': 'o' }), definitions: new Set([blobIdOf('v0')]) };
        assert.deepEqual(heldFolderOf(both, DEFINITION), { ok: true, folder: 'hr' });
        const plan = planOf(both, 'hr', agent);
        assert.ok(plan.status === 'planned');
        assert.deepEqual(plan.commit.changes.removed, ['hr/old.md']);
    });

    it('reads once a file its two branches hold alike, and no link', () => {
        const state = stateOf({ 'hr/support-rh.yaml': 'v0', 'old/support-rh.yaml': 'link' }, { 'hr/support-rh.yaml': 'v0', 'new/support-rh.yaml': 'v1' });
        const linked = { ...state, defaultBranch: { ...state.defaultBranch, links: new Set(['old/support-rh.yaml']) } };
        assert.deepEqual(definitionsToExamine(linked, DEFINITION), [blobIdOf('v0'), blobIdOf('v1')]);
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
    const message = recordingFolder('Back up', 'hr/x');
    const described = { definition: 'x.yaml', files: new Map([['need.md', 'v2']]) };
    const own = { 'hr/x/need.md': 'v1' };

    it('is backed up again to the folder its branch records, merged or not', () => {
        for (const state of [stateOf({}, own, 'pr', message), stateOf(own, own, undefined, message)]) {
            assert.deepEqual(heldFolderOf(state, 'x.yaml'), { ok: true, folder: 'hr/x' });
            assert.equal(planOf(state, 'hr/x', described).status, 'planned');
        }
    });

    it('does not take the files others added to that folder', () => {
        const plan = planOf(stateOf({ ...own, 'hr/x/guide.md': 'g' }, own, undefined, message), 'hr/x', described);
        assert.equal(plan.status, 'refused');
    });

    it('is backed up again to the folder its merged pull request records, its branch deleted', () => {
        const merged = { ...stateOf(own), pullRequest: pullRequestOf('merged', recordingFolder('Backed up', 'hr/x')) };
        assert.deepEqual(heldFolderOf(merged, 'x.yaml'), { ok: true, folder: 'hr/x' });
        assert.equal(planOf(merged, 'hr/x', described).status, 'planned');
    });

    it('is not backed up once its branch holds a commit of someone else, which may have brought their files', () => {
        const body = recordingFolder('Backed up', 'hr/x');
        const updated = { ...own, 'hr/x/README.md': 'r' };
        const open = { ...stateOf({ 'hr/x/README.md': 'r' }, updated, 'pr', 'Merge branch main'), pullRequest: pullRequestOf('open', body) };
        const merged = { ...stateOf(updated, updated, undefined, 'Merge branch main'), pullRequest: pullRequestOf('merged', body) };
        for (const state of [open, merged]) {
            assert.deepEqual(heldFolderOf(state, 'x.yaml'), { ok: true, folder: 'hr/x' });
            assert.match(JSON.stringify(planOf(state, 'hr/x', described)), /refused.*un commit qui ne vient pas de la factory/);
        }
    });

    it('has no folder left by a pull request closed without being merged', () => {
        const closed = { ...stateOf({ 'hr/x/guide.md': 'g' }), pullRequest: pullRequestOf('closed', recordingFolder('Backed up', 'hr/x')) };
        assert.deepEqual(heldFolderOf(closed, 'x.yaml'), { ok: true, folder: undefined });
        assert.equal(planOf(closed, 'hr/x', described).status, 'refused');
    });

    it('ignores a recorded folder that leaves the repository', () => {
        assert.deepEqual(heldFolderOf(stateOf({}, own, 'pr', recordingFolder('Back up', '../x')), 'x.yaml'), { ok: true, folder: undefined });
    });
});

describe('the commit of a backup', () => {
    it('makes the folder equal to the workspace and leaves the rest', () => {
        const state = stateOf({ 'README.md': 'r', 'hr/support-rh.yaml': 'v0', 'hr/old.md': 'o' });
        assert.deepEqual(planOf(state, 'hr', agent), {
            status: 'planned',
            commit: { baseTree: 'main-tree', parents: ['main-1'], changes: { written: new Map([['hr/support-rh.yaml', 'v1']]), removed: ['hr/old.md'] } }
        });
    });

    it('leaves in the folder what a workspace never holds: a file that is not text, a link', () => {
        const state = stateOf({ 'hr/support-rh.yaml': 'v0', 'hr/logo.png': 'png', 'hr/latest': 'link', 'hr/old.md': 'o' });
        const linked = { ...state, defaultBranch: { ...state.defaultBranch, links: new Set(['hr/latest']) } };
        const planned = planOf(linked, 'hr', agent, { 'hr/logo.png': 'other' });
        assert.ok(planned.status === 'planned');
        assert.deepEqual(planned.commit.changes.removed, ['hr/old.md']);
        assert.ok(!filesToExamine(linked, 'hr', agent).some(({ path }) => path === 'hr/latest'));
        const same = stateOf({ 'hr/support-rh.yaml': 'v1', 'hr/logo.png': 'png' });
        assert.equal(planOf(same, 'hr', agent, { 'hr/logo.png': 'other' }).status, 'up-to-date');
    });

    it('never removes the definition of another agent kept in the same folder', () => {
        assert.match(refusalOf(stateOf({ 'agents/support-rh.yaml': 'v0', 'agents/notes.yaml': 'n' }), 'agents'), /aussi l'agent « notes »/);
    });

    it('follows the backup branch while its pull request is open', () => {
        const plan = planOf(stateOf({}, { 'hr/support-rh.yaml': 'v0' }, 'pr'), 'hr', agent);
        assert.ok(plan.status === 'planned');
        assert.deepEqual([plan.commit.baseTree, plan.commit.parents], ['backup-tree', ['backup-1']]);
    });

    it('takes in the default branch once the pull request is merged or closed', () => {
        const plan = planOf(stateOf({ 'hr/support-rh.yaml': 'v0' }, { 'hr/support-rh.yaml': 'v0' }), 'hr', agent);
        assert.ok(plan.status === 'planned');
        assert.deepEqual([plan.commit.baseTree, plan.commit.parents], ['main-tree', ['backup-1', 'main-1']]);
    });

    it('is not made when nothing changes', () => {
        const same = { 'hr/support-rh.yaml': 'v1' };
        for (const state of [stateOf(same), stateOf({}, same, 'pr'), stateOf(same, same)]) assert.equal(planOf(state, 'hr', agent).status, 'up-to-date');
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
