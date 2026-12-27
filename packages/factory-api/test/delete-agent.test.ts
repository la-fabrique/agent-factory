import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DeleteAgent } from '../src/modules/agents/index.ts';
import type { AgentLock } from '../src/modules/publication/index.ts';
import { ForgetDeletedAgent, type RequestedTool, type ToolRegistry } from '../src/modules/tool-requests/index.ts';
import { InMemoryLocks } from '../src/modules/workspaces/adapters/in-memory-locks.ts';
import { AgentWorkspaces, StartAgent, WriteWorkspaceFile } from '../src/modules/workspaces/index.ts';
import { inMemoryStorage } from './in-memory-storage.ts';
import { lockLostAtCheck } from './lost-lock.ts';

// Platform: the agents declared, by whom; tools: the agents each requested tool is needed by.
function factory(
    options: { lock?: AgentLock; platform?: Record<string, 'factory' | 'other'>; reachable?: boolean; started?: string[]; tools?: RequestedTool[] } = {}
) {
    const platform = new Map(Object.entries(options.platform ?? {}));
    const storage = inMemoryStorage();
    for (const name of options.started ?? []) storage.workspaces.set(name, new Map([['need.md', 'besoin']]));
    const tools = new Map((options.tools ?? []).map(tool => [tool.name, tool]));
    const registry: ToolRegistry = {
        listRequested: async () => [...tools.values()],
        find: async name => tools.get(name),
        save: async tool => {
            tools.set(tool.name, tool);
        }
    };
    const unreachable = () => {
        if (options.reachable === false) throw new Error("registre d'agents injoignable");
    };
    const withdrawn: string[] = [];
    const lock = new InMemoryLocks();
    const forget = new ForgetDeletedAgent(registry);
    const deleteAgent = new DeleteAgent({
        platform: {
            ownerOf: async name => {
                unreachable();
                return platform.get(name);
            },
            withdraw: async name => {
                withdrawn.push(name);
                platform.delete(name);
            }
        },
        requestedTools: { forget: agent => forget.execute(agent) },
        workspaces: new AgentWorkspaces(storage),
        lock: options.lock ?? lock
    });
    return { platform, storage, tools, withdrawn, lock, deleteAgent };
}

const requested = (name: string, neededBy: string[]): RequestedTool => ({ name, description: 'x', state: 'requested', neededBy });

describe('deleting an agent', () => {
    it('removes the workspace of an agent abandoned while it was described', async () => {
        const { deleteAgent, storage } = factory({ started: ['conges-paie'] });
        assert.deepEqual(await deleteAgent.execute('conges-paie'), { status: 'deleted', name: 'conges-paie' });
        assert.equal(storage.workspaces.has('conges-paie'), false);
    });

    it('withdraws a published agent from the platform', async () => {
        const { deleteAgent, platform } = factory({ platform: { 'support-rh': 'factory' }, started: ['support-rh'] });
        await deleteAgent.execute('support-rh');
        assert.equal(platform.has('support-rh'), false);
    });

    it('withdraws an agent still starting, which no one has declared on the platform yet', async () => {
        const { deleteAgent, withdrawn } = factory({ started: ['support-rh'] });
        await deleteAgent.execute('support-rh');
        assert.deepEqual(withdrawn, ['support-rh']);
    });

    it('refuses to delete a platform agent the factory did not publish, with the reason', async () => {
        const { deleteAgent, platform, withdrawn } = factory({ platform: { 'factory-builder-agent': 'other' } });
        const result = await deleteAgent.execute('factory-builder-agent');
        assert.ok(result.status === 'refused' && result.reason.includes('pas été publié par la factory'), JSON.stringify(result));
        assert.equal(platform.get('factory-builder-agent'), 'other');
        assert.deepEqual(withdrawn, []);
    });

    it('leaves the agent as it was when the registry does not respond', async () => {
        const { deleteAgent, storage } = factory({ reachable: false, started: ['support-rh'], tools: [requested('donnees-paie', ['support-rh'])] });
        await assert.rejects(deleteAgent.execute('support-rh'), /injoignable/);
        assert.equal(storage.workspaces.has('support-rh'), true);
    });

    it('keeps a requested tool, no longer needed by the deleted agent', async () => {
        const { deleteAgent, tools } = factory({ tools: [requested('donnees-paie', ['conges-paie', 'support-rh'])] });
        await deleteAgent.execute('conges-paie');
        assert.deepEqual(tools.get('donnees-paie'), requested('donnees-paie', ['support-rh']));
    });

    it('waits for the publication in progress, then withdraws the agent it started', async () => {
        const { deleteAgent, platform, lock, storage } = factory({ started: ['support-rh'] });
        const publication = lock.run('support-rh', async () => {
            await new Promise(resolve => setTimeout(resolve, 10));
            platform.set('support-rh', 'factory');
        });
        await Promise.all([publication, deleteAgent.execute('support-rh')]);
        assert.equal(platform.has('support-rh'), false);
        assert.equal(storage.workspaces.has('support-rh'), false);
    });

    for (const step of [1, 2, 3]) {
        it(`stops before its step ${step} when the lock is lost by then`, async () => {
            const tools = [requested('donnees-paie', ['support-rh'])];
            const kept = factory({ lock: lockLostAtCheck(step), started: ['support-rh'], tools });
            await assert.rejects(kept.deleteAgent.execute('support-rh'), /lock lost/);
            const done = [kept.withdrawn.length === 1, kept.tools.get('donnees-paie')?.neededBy.length === 0, !kept.storage.workspaces.has('support-rh')];
            assert.deepEqual(done, [step > 1, step > 2, false]);
        });
    }

    it('writes back only the tools the deleted agent needed', async () => {
        const other = requested('planning', ['conges-paie']);
        const { deleteAgent, tools } = factory({ tools: [other, requested('donnees-paie', ['support-rh'])] });
        await deleteAgent.execute('support-rh');
        assert.equal(tools.get('planning'), other);
    });

    it('refuses an invalid name', async () => {
        const result = await factory().deleteAgent.execute('../etc');
        assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"));
    });
});

describe('the assistant after a deletion', () => {
    it('is told that the agent was deleted when it writes in it', async () => {
        const { deleteAgent, storage } = factory({ started: ['conges-paie'] });
        await deleteAgent.execute('conges-paie');
        const result = await new WriteWorkspaceFile(storage).execute({ agent: 'conges-paie', path: 'need.md', content: 'Congés' });
        assert.ok(result.status === 'refused' && result.reason.includes('a été supprimé'), JSON.stringify(result));
        assert.equal(storage.workspaces.has('conges-paie'), false);
    });

    it('cannot bring the deleted agent back by submitting its definition', async () => {
        const { deleteAgent, storage } = factory({ started: ['conges-paie'] });
        await deleteAgent.execute('conges-paie');
        await assert.rejects(new AgentWorkspaces(storage).saveDefinition('conges-paie', 'agents: {}'), /a été supprimé/);
        assert.equal(storage.workspaces.has('conges-paie'), false);
    });

    it('starts a new agent under the deleted name, and writes in it', async () => {
        const { deleteAgent, storage } = factory({ started: ['conges-paie'] });
        await deleteAgent.execute('conges-paie');
        assert.deepEqual(await new StartAgent(storage).execute('conges-paie'), { status: 'started', name: 'conges-paie', uid: 'uid-1' });
        const result = await new WriteWorkspaceFile(storage).execute({ agent: 'conges-paie', path: 'need.md', content: 'Congés' });
        assert.equal(result.status, 'written');
    });
});
