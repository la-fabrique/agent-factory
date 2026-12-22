import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { VolumeWorkspaces } from '../src/modules/workspaces/adapters/volume-workspaces.ts';
import { freeNameFor, normalizeAgentName } from '../src/modules/workspaces/domain/agent-name.ts';
import { fileTheAssistantMayWrite, workspacePathOf } from '../src/modules/workspaces/domain/workspace-path.ts';
import { AgentWorkspaces, ChangeAgent, ReadWorkspace, StartAgent, WriteWorkspaceFile } from '../src/modules/workspaces/index.ts';
import { digestOf } from '../src/shared/digest.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

describe('agent name', () => {
    it('makes a name written in plain words readable', () => {
        assert.equal(normalizeAgentName('Congés RH'), 'conges-rh');
        assert.equal(normalizeAgentName('  --Support  RH !-- '), 'support-rh');
    });

    it('refuses a name with nothing readable left', () => {
        assert.equal(normalizeAgentName('!!!'), undefined);
    });

    it('cuts a long name to 63 characters without a trailing dash', () => {
        const name = normalizeAgentName(`${'a'.repeat(62)} b`);
        assert.equal(name, 'a'.repeat(62));
    });

    it('suggests the first free numbered name, within 63 characters', () => {
        assert.equal(
            freeNameFor('support-rh', name => name === 'support-rh-2'),
            'support-rh-3'
        );
        assert.equal(freeNameFor('a'.repeat(63), () => false).length, 63);
    });
});

describe('workspace path', () => {
    it('keeps a relative path, folders included, without "." segments', () => {
        assert.deepEqual(workspacePathOf('./evals/./leave-balance.md'), { ok: true, path: 'evals/leave-balance.md' });
    });

    it('refuses a path that leaves the workspace or is absolute', () => {
        for (const path of ['../other-agent/need.md', 'evals/../../x.md', '/etc/passwd', 'evals\\..\\x.md']) {
            const outcome = workspacePathOf(path);
            assert.ok(!outcome.ok && outcome.reason.includes('hors du workspace'), path);
        }
    });

    it('refuses an empty path', () => {
        assert.equal(workspacePathOf('./').ok, false);
    });

    it('refuses the definition written as a plain file, however its path is written', () => {
        for (const path of ['support-rh.yaml', './support-rh.yaml', 'evals/../support-rh.yaml']) {
            const outcome = fileTheAssistantMayWrite('support-rh', path);
            assert.ok(!outcome.ok && outcome.reason.includes('submit_agent_definition'), path);
        }
    });
});

describe('agent workspaces', () => {
    it('starts an agent under its readable name', async () => {
        const storage = inMemoryStorage();
        assert.deepEqual(await new StartAgent(storage).execute('Congés RH'), { status: 'started', name: 'conges-rh', uid: 'uid-1' });
        assert.ok(storage.workspaces.has('conges-rh'));
    });

    it('refuses a name already taken and suggests a free one', async () => {
        const storage = inMemoryStorage();
        const start = new StartAgent(storage);
        await start.execute('support-rh');
        const result = await start.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes('déjà pris'));
        assert.equal(result.suggestedName, 'support-rh-2');
    });

    it('writes a file of a started agent', async () => {
        const storage = inMemoryStorage();
        await new StartAgent(storage).execute('support-rh');
        const result = await new WriteWorkspaceFile(storage).execute({ agent: 'support-rh', path: './need.md', content: 'Congés' });
        assert.deepEqual(result, { status: 'written', agent: 'support-rh', path: 'need.md' });
        assert.equal(await new ReadWorkspace(storage).file('support-rh', 'need.md'), 'Congés');
    });

    it('refuses to write a file of an agent that was not started', async () => {
        const result = await new WriteWorkspaceFile(inMemoryStorage()).execute({ agent: 'support-rh', path: 'need.md', content: '' });
        assert.ok(result.status === 'refused' && result.reason.includes('start_agent'));
    });

    it('refuses to write under a name that is not an agent name, such as the ready marks folder', async () => {
        const storage = inMemoryStorage();
        storage.workspaces.set('.ready', new Map());
        for (const agent of ['.ready', '..', 'support-rh/..']) {
            const result = await new WriteWorkspaceFile(storage).execute({ agent, path: 'support-rh', content: 'digest' });
            assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"), agent);
        }
        assert.equal(storage.workspaces.get('.ready')?.size, 0);
    });

    it('reads nothing outside an agent workspace', async () => {
        const storage = inMemoryStorage();
        storage.workspaces.set('.ready', new Map([['support-rh', 'digest']]));
        await new StartAgent(storage).execute('support-rh');
        const read = new ReadWorkspace(storage);
        assert.equal(await read.files('.ready'), undefined);
        assert.equal(await read.file('.ready', 'support-rh'), undefined);
        assert.equal(await read.file('support-rh', '../.ready/support-rh'), undefined);
    });

    it('lists no workspace for an unknown agent', async () => {
        assert.equal(await new ReadWorkspace(inMemoryStorage()).files('support-rh'), undefined);
    });

    it('keeps a checked definition in the workspace, starting it when needed', async () => {
        const storage = inMemoryStorage();
        const workspaces = new AgentWorkspaces(storage);
        await workspaces.saveDefinition('support-rh', 'agents: {}');
        assert.equal(await workspaces.draftOf('support-rh'), 'agents: {}');
        assert.deepEqual(await new ReadWorkspace(storage).files('support-rh'), ['support-rh.yaml']);
    });
});

describe('agent uid on the volume', () => {
    const volume = async <T>(use: (storage: VolumeWorkspaces, dir: string) => Promise<T>): Promise<T> => {
        const dir = await mkdtemp(join(tmpdir(), 'workspaces-'));
        try {
            return await use(new VolumeWorkspaces(dir), dir);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    };

    it('keeps the uid given when the agent started', () =>
        volume(async storage => {
            const start = await new StartAgent(storage).execute('conges-paie');
            assert.ok(start.status === 'started');
            assert.equal(await storage.uidOf('conges-paie'), start.uid);
        }));

    it('never gives the uid of a deleted agent to a new agent of the same name', () =>
        volume(async storage => {
            const first = await new StartAgent(storage).execute('conges-paie');
            await storage.delete('conges-paie');
            assert.equal(await storage.uidOf('conges-paie'), undefined);
            const second = await new StartAgent(storage).execute('conges-paie');
            assert.ok(first.status === 'started' && second.status === 'started');
            assert.notEqual(second.uid, first.uid);
        }));

    it('gives a lasting uid to an agent kept from before uids existed', () =>
        volume(async (storage, dir) => {
            await mkdir(join(dir, 'support-rh'));
            const uid = await storage.uidOf('support-rh');
            assert.match(uid ?? '', /^[0-9a-f-]{36}$/);
            assert.equal(await storage.uidOf('support-rh'), uid);
        }));

    it('gives a new agent a fresh uid even when a deletion left the old uid behind', () =>
        volume(async (storage, dir) => {
            const first = await new StartAgent(storage).execute('conges-paie');
            assert.ok(first.status === 'started');
            await rm(join(dir, 'conges-paie'), { recursive: true });
            const second = await new StartAgent(storage).execute('conges-paie');
            assert.ok(second.status === 'started');
            assert.notEqual(second.uid, first.uid);
        }));

    it('keeps the uid of an agent whose deletion was cut short', () =>
        volume(async (storage, dir) => {
            const start = await new StartAgent(storage).execute('conges-paie');
            await mkdir(join(dir, '.deleted'));
            // A read-only volume root makes removing the workspace fail.
            await chmod(dir, 0o555);
            try {
                await assert.rejects(storage.delete('conges-paie'));
            } finally {
                await chmod(dir, 0o755);
            }
            assert.ok(start.status === 'started');
            assert.equal(await storage.uidOf('conges-paie'), start.uid);
        }));

    it('agrees on one uid when two first reads arrive together', () =>
        volume(async (storage, dir) => {
            await mkdir(join(dir, 'support-rh'));
            const uids = await Promise.all(Array.from({ length: 20 }, () => storage.uidOf('support-rh')));
            assert.equal(new Set(uids).size, 1);
            assert.match(uids[0] ?? '', /^[0-9a-f-]{36}$/);
        }));

    it('replaces an empty uid file left by a crash', () =>
        volume(async (storage, dir) => {
            await mkdir(join(dir, 'support-rh'));
            await mkdir(join(dir, '.uids'));
            await writeFile(join(dir, '.uids', 'support-rh'), '');
            assert.match((await storage.uidOf('support-rh')) ?? '', /^[0-9a-f-]{36}$/);
        }));

    it('does not take a workspace it cannot look at for a missing one', () =>
        volume(async (storage, dir) => {
            // A link to itself fails with ELOOP, whoever runs the test.
            await symlink('support-rh', join(dir, 'support-rh'));
            await assert.rejects(storage.uidOf('support-rh'), { code: 'ELOOP' });
        }));

    it('does not replace a uid it cannot read', () =>
        volume(async (storage, dir) => {
            await mkdir(join(dir, 'support-rh'));
            await mkdir(join(dir, '.uids'));
            await symlink('support-rh', join(dir, '.uids', 'support-rh'));
            await assert.rejects(storage.uidOf('support-rh'), { code: 'ELOOP' });
            assert.deepEqual(await readdir(join(dir, '.uids')), ['support-rh']);
        }));

    it('gives no uid to an agent without a workspace', () => volume(async storage => assert.equal(await storage.uidOf('support-rh'), undefined)));
});

describe('published versions on the volume', () => {
    const volume = async (use: (workspaces: AgentWorkspaces, storage: VolumeWorkspaces, dir: string) => Promise<void>): Promise<void> => {
        const dir = await mkdtemp(join(tmpdir(), 'versions-'));
        try {
            const storage = new VolumeWorkspaces(dir);
            await use(new AgentWorkspaces(storage), storage, dir);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    };
    const versionFile = (dir: string, version: string, path: string) => readFile(join(dir, '.versions', 'support-rh', version, path), 'utf8');

    it('keeps the published version when a new draft is saved', () =>
        volume(async (workspaces, _storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            const version = await workspaces.freezeVersion('support-rh', digestOf('v1'));
            await workspaces.saveDefinition('support-rh', 'v2');
            assert.equal(await versionFile(dir, version, 'support-rh.yaml'), 'v1');
        }));

    it('gives the same version to the same files', () =>
        volume(async (workspaces, _storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            const version = await workspaces.freezeVersion('support-rh', digestOf('v1'));
            assert.equal(await workspaces.freezeVersion('support-rh', digestOf('v1')), version);
            assert.deepEqual(await readdir(join(dir, '.versions', 'support-rh')), [version]);
        }));

    it('keeps a new version when a file other than the definition changed', () =>
        volume(async (workspaces, storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            await storage.write('support-rh', 'scripts/leave.sh', 'echo 1');
            const first = await workspaces.freezeVersion('support-rh', digestOf('v1'));
            await storage.write('support-rh', 'scripts/leave.sh', 'echo 2');
            const second = await workspaces.freezeVersion('support-rh', digestOf('v1'));
            assert.notEqual(second, first);
            assert.equal(await versionFile(dir, first, 'scripts/leave.sh'), 'echo 1');
            assert.equal(await versionFile(dir, second, 'scripts/leave.sh'), 'echo 2');
        }));

    it('leaves the need out: changing it alone keeps the version', () =>
        volume(async (workspaces, storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            await storage.write('support-rh', 'need.md', 'Groups: human-resources');
            const first = await workspaces.freezeVersion('support-rh', digestOf('v1'));
            await storage.write('support-rh', 'need.md', 'Groups: it');
            assert.equal(await workspaces.freezeVersion('support-rh', digestOf('v1')), first);
            assert.deepEqual(await readdir(join(dir, '.versions', 'support-rh', first)), ['support-rh.yaml']);
            assert.equal(await storage.read('support-rh', 'need.md'), 'Groups: it');
        }));

    it('never names a version after the digest of its definition', () =>
        volume(async workspaces => {
            await workspaces.saveDefinition('support-rh', 'v1');
            assert.notEqual(await workspaces.freezeVersion('support-rh', digestOf('v1')), digestOf('v1'));
        }));

    it('keeps nothing of a workspace whose definition is no longer the one declared ready', () =>
        volume(async (workspaces, _storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            await workspaces.saveDefinition('support-rh', 'v2');
            await assert.rejects(workspaces.freezeVersion('support-rh', digestOf('v1')), /définition a changé/);
            assert.deepEqual(await readdir(join(dir, '.versions', 'support-rh')), []);
        }));

    it('deletes the versions with the agent', () =>
        volume(async (workspaces, _storage, dir) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            await workspaces.freezeVersion('support-rh', digestOf('v1'));
            await workspaces.delete('support-rh');
            assert.deepEqual(await readdir(join(dir, '.versions')), []);
        }));

    it('is not listed among the agents', () =>
        volume(async (workspaces, storage) => {
            await workspaces.saveDefinition('support-rh', 'v1');
            await workspaces.freezeVersion('support-rh', digestOf('v1'));
            assert.deepEqual(await storage.names(), ['support-rh']);
        }));
});

describe('change an agent', () => {
    it('takes up the agent under its own name, from its need and its definition', async () => {
        const storage = inMemoryStorage();
        await storage.write('support-rh', 'need.md', '# Besoin');
        await storage.write('support-rh', 'support-rh.yaml', 'agents: {}');
        assert.deepEqual(await new ChangeAgent(storage).execute('support-rh'), {
            status: 'opened',
            name: 'support-rh',
            need: '# Besoin',
            definition: 'agents: {}'
        });
        assert.deepEqual(await storage.names(), ['support-rh']);
    });

    it('refuses an agent the factory does not know, without starting it', async () => {
        const storage = inMemoryStorage();
        const result = await new ChangeAgent(storage).execute('conges-rh');
        assert.ok(result.status === 'refused' && result.reason.includes("la factory n'a pas d'agent « conges-rh »"), JSON.stringify(result));
        assert.deepEqual(await storage.names(), []);
    });

    it('tells that a deleted agent was deleted', async () => {
        const storage = inMemoryStorage();
        await storage.write('support-rh', 'support-rh.yaml', 'agents: {}');
        await storage.delete('support-rh');
        const result = await new ChangeAgent(storage).execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes('a été supprimé'), JSON.stringify(result));
    });
});
