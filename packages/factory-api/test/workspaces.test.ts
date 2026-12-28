import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { freeNameFor, normalizeAgentName } from '../src/modules/workspaces/domain/agent-name.ts';
import { versionDigestOf } from '../src/modules/workspaces/domain/version-digest.ts';
import { fileTheAssistantMayWrite, workspacePathOf } from '../src/modules/workspaces/domain/workspace-path.ts';
import { AgentWorkspaces, ChangeAgent, ReadWorkspace, StartAgent, WriteWorkspaceFile } from '../src/modules/workspaces/index.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

describe('agent name', () => {
    it('makes a name written in plain words readable', () => {
        assert.equal(normalizeAgentName('Congés RH'), 'conges-rh');
        assert.equal(normalizeAgentName('  --Support  RH !-- '), 'support-rh');
        assert.equal(normalizeAgentName('Congés payés'), 'conges-payes');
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
        assert.equal(
            freeNameFor(`${'a'.repeat(60)}-bb`, () => false),
            `${'a'.repeat(60)}-2`
        );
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

    it('starts no agent under a name with nothing readable left', async () => {
        const storage = inMemoryStorage();
        const result = await new StartAgent(storage).execute('!!!');
        assert.ok(result.status === 'refused' && result.reason.includes('« !!! »'));
        assert.deepEqual(await storage.names(), []);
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

    it('refuses a path that no file system can hold', async () => {
        const storage = inMemoryStorage();
        await new StartAgent(storage).execute('support-rh');
        const write = (path: string) => new WriteWorkspaceFile(storage).execute({ agent: 'support-rh', path, content: '' });
        assert.equal((await write(`docs/${'a'.repeat(255)}`)).status, 'written');
        const longest = `${'folder/'.repeat(146)}ab`;
        assert.equal((await write(longest)).status, 'written');
        for (const path of [`${longest}c`, `docs/${'a'.repeat(256)}`, 'é'.repeat(128), 'folder/'.repeat(200) + 'a.md']) {
            const result = await write(path);
            assert.ok(result.status === 'refused' && result.reason.includes('trop long'), path);
        }
    });

    it('refuses a file under the name of another one, saying which', async () => {
        const storage = inMemoryStorage();
        await new StartAgent(storage).execute('support-rh');
        storage.write = async () => ({ status: 'clash', path: 'skills/leave.md' });
        const result = await new WriteWorkspaceFile(storage).execute({ agent: 'support-rh', path: 'skills', content: '' });
        assert.ok(result.status === 'refused' && result.reason.includes('« skills/leave.md »'), JSON.stringify(result));
    });

    it('keeps and gives nothing under a name that is not an agent name', async () => {
        const storage = inMemoryStorage();
        await storage.write('.ready', '.ready.yaml', 'x');
        await storage.writeEvaluation('.ready', 'x');
        await storage.markReady('.ready', 'x');
        const workspaces = new AgentWorkspaces(storage);
        assert.deepEqual(await workspaces.names(), []);
        for (const read of ['uidOf', 'draftOf', 'readyDigestOf', 'lastEvaluation'] as const) assert.equal(await workspaces[read]('.ready'), undefined, read);
        await workspaces.eraseReady('.ready');
        assert.equal(await storage.readyDigestOf('.ready'), 'x');
        for (const write of ['saveDefinition', 'markReady', 'writeEvaluation', 'freezeVersion', 'delete'] as const)
            await assert.rejects(workspaces[write]('.ready', 'y'), /nom d'agent invalide/, write);
    });

    it('lists the files sorted', async () => {
        const storage = inMemoryStorage();
        for (const path of ['need.md', 'AGENTS.md']) await storage.write('support-rh', path, 'x');
        assert.deepEqual(await new ReadWorkspace(storage).files('support-rh'), ['AGENTS.md', 'need.md']);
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

    it('keeps a checked definition and its ready mark in the workspace, starting it when needed', async () => {
        const storage = inMemoryStorage();
        const workspaces = new AgentWorkspaces(storage);
        await workspaces.saveDefinition('support-rh', 'agents: {}');
        assert.equal(await workspaces.draftOf('support-rh'), 'agents: {}');
        await workspaces.markReady('support-rh', 'digest');
        assert.equal(await workspaces.readyDigestOf('support-rh'), 'digest');
        assert.deepEqual(await new ReadWorkspace(storage).files('support-rh'), ['support-rh.yaml']);
    });
});

describe('version digest', () => {
    const file = (path: string, content: string) => ({ path, content: Buffer.from(content) });

    it('is the one the agent deployer computes, whatever the order of the files', () => {
        const files = [
            file('support-rh.yaml', 'agents: {}\n'),
            file('AGENTS.md', 'Réponds en français.\n'),
            file('.agents/skills/leave/SKILL.md', 'Leave rules\n')
        ];
        const digest = '7f600b245ae718e4965e4d1627a57f8354d4e27dc4b4169fc0edfd317389f7a5';
        assert.equal(versionDigestOf(files), digest);
        assert.equal(versionDigestOf(files.toReversed()), digest);
    });

    it('changes with a path or a content', () => {
        const digests = [[file('a', 'bc')], [file('ab', 'c')], [file('a', 'bd')], [file('a', 'b'), file('c', '')]].map(versionDigestOf);
        assert.equal(new Set(digests).size, digests.length);
    });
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
            definition: 'agents: {}',
            skills: []
        });
        assert.deepEqual(await storage.names(), ['support-rh']);
    });

    it('takes up an agent that has neither a need nor a definition yet', async () => {
        const storage = inMemoryStorage();
        await new StartAgent(storage).execute('support-rh');
        assert.deepEqual(await new ChangeAgent(storage).execute('support-rh'), { status: 'opened', name: 'support-rh', skills: [] });
    });

    it('gives the skills of the agent whole, and no other file', async () => {
        const storage = inMemoryStorage();
        const maternity = '.agents/skills/maternity-leave/SKILL.md';
        const illness = '.agents/skills/illness/SKILL.md';
        await storage.write('support-rh', maternity, '# Congé maternité');
        await storage.write('support-rh', illness, '# Maladie');
        for (const path of ['AGENTS.md', 'skills/other/SKILL.md', '.agents/skills/SKILL.md', '.agents/skills/illness/notes.md'])
            await storage.write('support-rh', path, 'x');
        const change = await new ChangeAgent(storage).execute('support-rh');
        assert.deepEqual(change.status === 'opened' && change.skills, [
            { name: 'illness', path: illness, content: '# Maladie' },
            { name: 'maternity-leave', path: maternity, content: '# Congé maternité' }
        ]);
    });

    it('refuses an invalid name, saying the rule', async () => {
        const result = await new ChangeAgent(inMemoryStorage()).execute('../etc');
        assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"), JSON.stringify(result));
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
