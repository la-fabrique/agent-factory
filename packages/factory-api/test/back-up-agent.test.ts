import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBackupHandlers } from '../src/api/rest/index.ts';
import type { BackupRepositoryStorage, GitHost } from '../src/modules/backups/application/ports.ts';
import type { RepositoryState } from '../src/modules/backups/domain/backup-plan.ts';
import { BackUpAgent, type BackupRepository, ConfigureBackupRepositories, LoadAgent, RepositoryFailure } from '../src/modules/backups/index.ts';
import { bearerOf, callRoute } from './call-route.ts';

const personOf = (name: string, ...roles: string[]) => ({
    authorization: bearerOf({ preferred_username: name, email: 'paul@example.com', realm_access: { roles } })
});
const paul = personOf('paul', 'agent-editor');
const jean = personOf('jean', 'resource-admin');
const alice = personOf('alice', 'platform-admin', 'agent-editor', 'resource-admin');

const HR_AGENTS: BackupRepository = { name: 'hr-agents', host: 'github', address: 'https://github.com/acme/hr-agents' };

function inMemoryRepositories(...configured: BackupRepository[]): BackupRepositoryStorage {
    const kept = new Map(configured.map(repository => [repository.name, repository]));
    return {
        list: async () => [...kept.values()],
        find: async name => kept.get(name),
        save: async repository => void kept.set(repository.name, repository),
        remove: async name => kept.delete(name)
    };
}

type Setup = { configured?: BackupRepository[]; state?: Partial<RepositoryState>; read?: GitHost['read'] };

function factory({ configured = [HR_AGENTS], state = {}, read }: Setup = {}) {
    const calls: unknown[] = [];
    const host: GitHost = {
        read:
            read ??
            (async () => ({ defaultBranch: { name: 'main', commit: 'main-1', tree: 'main-tree', files: new Map(), links: new Set<string>() }, ...state })),
        readFolder: async () => ({ status: 'no-folder', branch: 'main' }),
        textOf: async (_, id) => (id === 'image' ? undefined : id),
        write: async (repository, backup) => void calls.push(['write', repository.access, backup]),
        openPullRequest: async (_, request) => {
            calls.push(['pull-request', request]);
            return 'https://github.com/acme/hr-agents/pull/1';
        }
    };
    const repositories = inMemoryRepositories(...configured);
    const files: Record<string, Map<string, string>> = { 'support-rh': new Map([['support-rh.yaml', 'v1']]), started: new Map() };
    const access = { of: async () => 's3cret' };
    const loadAgent = new LoadAgent({
        repositories,
        access,
        hosts: { github: host },
        check: { refusalsOf: async () => [] },
        agents: { create: async () => true }
    });
    const backUpAgent = new BackUpAgent({
        repositories,
        access,
        hosts: { github: host },
        workspaces: { filesOf: async agent => files[agent] },
        definitions: { declaresAgents: text => text.startsWith('agents:') }
    });
    const handlers = createBackupHandlers({ backUpAgent, loadAgent, configureBackupRepositories: new ConfigureBackupRepositories(repositories) });
    const backUp = (agent: string, body: object) =>
        callRoute(handlers, `/api/agents/${agent}/backup`, { method: 'POST', headers: paul, body: JSON.stringify(body) });
    return { calls, handlers, backUp };
}

describe('backing up an agent', () => {
    it('tells where the agent would go and writes nothing', async () => {
        const { calls, handlers } = factory();
        const { status, body } = await callRoute(handlers, '/api/agents/support-rh/backup?repository=hr-agents', { headers: paul });
        assert.deepEqual([status, body], [200, { repository: 'hr-agents', folder: 'support-rh', isFolderFixed: false, branch: 'backup/support-rh' }]);
        assert.deepEqual(calls, []);
    });

    it('commits the files and opens the pull request, both naming Paul without his email', async () => {
        const { calls, backUp } = factory();
        const { status, body } = await backUp('support-rh', { repository: 'hr-agents', folder: 'hr/support-rh' });
        assert.deepEqual([status, body], [200, { status: 'backed-up', pullRequest: 'https://github.com/acme/hr-agents/pull/1' }]);
        const text = 'Backed up from the factory by paul\n\nBackup-Folder: hr/support-rh';
        assert.deepEqual(calls, [
            [
                'write',
                's3cret',
                {
                    branch: 'backup/support-rh',
                    isNew: true,
                    commit: {
                        baseTree: 'main-tree',
                        parents: ['main-1'],
                        changes: { written: new Map([['hr/support-rh/support-rh.yaml', 'v1']]), removed: [] }
                    },
                    message: `Back up the agent support-rh\n\n${text}`
                }
            ],
            ['pull-request', { branch: 'backup/support-rh', into: 'main', title: 'Back up the agent support-rh', body: text }]
        ]);
    });

    it('keeps the open pull request', async () => {
        const backupBranch = {
            commit: 'backup-1',
            tree: 'backup-tree',
            links: new Set<string>(),
            message: '',
            files: new Map([['support-rh/support-rh.yaml', 'agents: other']])
        };
        const pullRequest = { url: 'https://github.com/acme/hr-agents/pull/7', state: 'open' as const, body: '' };
        const { calls, backUp } = factory({ state: { backupBranch, pullRequest } });
        const { body } = await backUp('support-rh', { repository: 'hr-agents' });
        assert.deepEqual(body, { status: 'backed-up', pullRequest: 'https://github.com/acme/hr-agents/pull/7' });
        assert.equal(calls.length, 1);
    });

    it('reads the files it would remove, and leaves those a workspace never holds', async () => {
        const files = new Map([
            ['hr/support-rh.yaml', 'agents: old'],
            ['hr/logo.png', 'image'],
            ['hr/cases.yaml', 'cases: []']
        ]);
        const { calls, backUp } = factory({ state: { defaultBranch: { name: 'main', commit: 'c', tree: 't', links: new Set<string>(), files } } });
        await backUp('support-rh', { repository: 'hr-agents' });
        const [, , written] = calls[0] as [string, string, { commit: { changes: { removed: string[] } } }];
        assert.deepEqual(written.commit.changes.removed, ['hr/cases.yaml']);
    });

    it('does not take for its folder the one of a file named like its definition that holds something else', async () => {
        const files = new Map([
            ['evals/support-rh.yaml', 'cases: []'],
            ['evals/other.yaml', 'cases: []']
        ]);
        const state = { defaultBranch: { name: 'main', commit: 'c', tree: 't', links: new Set<string>(), files } };
        const { calls, handlers, backUp } = factory({ state });
        const { body } = await callRoute(handlers, '/api/agents/support-rh/backup?repository=hr-agents', { headers: paul });
        assert.deepEqual([body.folder, body.isFolderFixed], ['support-rh', false]);
        const refused = await backUp('support-rh', { repository: 'hr-agents', folder: 'evals' });
        assert.match(String(refused.body.error), /« evals » du dépôt contient déjà d'autres fichiers/);
        assert.deepEqual(calls, []);
        await backUp('support-rh', { repository: 'hr-agents' });
        const [, , written] = calls[0] as [string, string, { commit: { changes: { removed: string[] } } }];
        assert.deepEqual(written.commit.changes.removed, []);
    });

    it('is refused, and writes nothing, without a repository, a file, or the folder the repository holds the agent in', async () => {
        const held = {
            defaultBranch: { name: 'main', commit: 'c', tree: 't', links: new Set<string>(), files: new Map([['hr/support-rh.yaml', 'agents: x']]) }
        };
        for (const [setup, agent, body, reason] of [
            [{ configured: [] }, 'support-rh', { repository: 'hr-agents' }, /aucun dépôt de sauvegarde/],
            [{}, 'support-rh', { repository: 'paul-agents' }, /« paul-agents » n'est pas configuré/],
            [{}, 'support-rh', { repository: 'hr-agents', folder: '../x' }, /n'est pas un dossier du dépôt/],
            [{}, 'support-rh', { repository: 'hr-agents', folder: '' }, /à la racine/],
            [{}, 'started', { repository: 'hr-agents' }, /aucun fichier/],
            [{ state: held }, 'support-rh', { repository: 'hr-agents', folder: 'support-rh' }, /dans le dossier « hr »/]
        ] as [Setup, string, object, RegExp][]) {
            const { calls, backUp } = factory(setup);
            const refused = await backUp(agent, body);
            assert.equal(refused.status, 409);
            assert.match(String(refused.body.error), reason);
            assert.deepEqual(calls, []);
        }
    });

    it('answers 404 for an unknown agent, 400 for a request it cannot read, 405 for another method', async () => {
        const { backUp, handlers } = factory();
        assert.equal((await backUp('nobody', { repository: 'hr-agents' })).status, 404);
        for (const body of [{}, { repository: 1 }, { repository: 'hr-agents', folder: 3 }]) assert.equal((await backUp('support-rh', body)).status, 400);
        assert.equal((await callRoute(handlers, '/api/agents/support-rh/backup', { headers: paul })).status, 400);
        assert.equal((await callRoute(handlers, '/api/agents/support-rh/backup', { method: 'DELETE', headers: paul })).status, 405);
    });

    it('tells why the host failed, and nothing of an unexpected error', async () => {
        for (const [error, told] of [
            [new RepositoryFailure('le dépôt ne répond pas'), 'le dépôt ne répond pas'],
            [new Error('password=x'), 'la sauvegarde est indisponible pour le moment']
        ] as const) {
            const failed = await factory({ read: () => Promise.reject(error) }).backUp('support-rh', { repository: 'hr-agents' });
            assert.deepEqual([failed.status, failed.body], [503, { error: told }]);
        }
    });
});

describe('configuring the repositories of the backups', () => {
    const configure = (handlers: ReturnType<typeof factory>['handlers'], headers: Record<string, string>, method = 'PUT') =>
        callRoute(handlers, '/api/backup-repositories/hr-agents', { method, headers, ...(method === 'PUT' ? { body: JSON.stringify(HR_AGENTS) } : {}) });

    it('is for a platform administrator only, whom Paul and Jean are told of', async () => {
        const { handlers } = factory({ configured: [] });
        for (const person of [paul, jean]) {
            for (const method of ['PUT', 'DELETE']) {
                const refused = await configure(handlers, person, method);
                assert.equal(refused.status, 403);
                assert.match(String(refused.body.error), /seul un administrateur de la plateforme/);
            }
        }
        assert.deepEqual(await configure(handlers, alice), { status: 200, body: { repository: HR_AGENTS } });
        assert.deepEqual((await callRoute(handlers, '/api/backup-repositories', { headers: paul })).body, { repositories: [HR_AGENTS] });
        assert.equal((await callRoute(handlers, '/api/backup-repositories', { headers: jean })).status, 403);
        assert.deepEqual([(await configure(handlers, alice, 'DELETE')).status, (await configure(handlers, alice, 'DELETE')).status], [204, 404]);
    });
});
