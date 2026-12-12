import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { VolumePublicationRecords } from '../src/modules/publication/adapters/volume-publication-records.ts';
import { DeactivateAgents, type PublishedTool } from '../src/modules/publication/index.ts';
import { AgentLocks } from '../src/shared/agent-locks.ts';

const LEAVE: PublishedTool = { name: 'leave-balances', title: 'Leave balances' };
const PAYROLL: PublishedTool = { name: 'payroll-data', title: 'Payroll data' };

type Options = {
    published: Record<string, PublishedTool[]>;
    /** The company tools the registry still holds. */
    declared: PublishedTool[];
    /** Agents the deployer cannot withdraw. */
    stuck?: string[];
    /** Runs while the round withdraws the agent, as a publication or deletion arriving at that moment would. */
    meanwhile?: (records: VolumePublicationRecords, locks: AgentLocks) => Promise<void>;
};

// Records kept on a temporary volume; deployer and ready marks in memory.
async function platform(options: Options) {
    const dir = await mkdtemp(join(tmpdir(), 'publication-records-'));
    const records = new VolumePublicationRecords(dir);
    for (const [name, tools] of Object.entries(options.published)) await records.recordPublished(name, tools);
    const running = new Set(Object.keys(options.published));
    const ready = new Set(Object.keys(options.published));
    const lock = new AgentLocks();
    const deactivate = new DeactivateAgents({
        records,
        declared: {
            names: async () => {
                const names = new Set(options.declared.map(tool => tool.name));
                await options.meanwhile?.(records, lock);
                return names;
            }
        },
        deployer: {
            deploy: async () => {},
            withdraw: async name => {
                if (options.stuck?.includes(name)) throw new Error("deployer d'agents injoignable");
                running.delete(name);
            }
        },
        readyMarks: {
            erase: async name => {
                ready.delete(name);
            }
        },
        lock
    });
    return { deactivate, records, running, ready, lock, cleanUp: () => rm(dir, { recursive: true, force: true }) };
}

describe('deactivate the agents whose tool the IT withdrew', () => {
    it('withdraws the agent from the chat, makes it a draft and keeps why', async () => {
        const { deactivate, records, running, ready, cleanUp } = await platform({ published: { conges: [LEAVE] }, declared: [PAYROLL] });
        try {
            assert.deepEqual(await deactivate.execute(), { deactivated: ['conges'], failures: [] });
            assert.equal(running.has('conges'), false);
            assert.equal(ready.has('conges'), false);
            assert.match((await records.deactivationOf('conges')) ?? '', /« Leave balances »/);
        } finally {
            await cleanUp();
        }
    });

    it('keeps the agent whose tools the registry still holds', async () => {
        const { deactivate, records, running, cleanUp } = await platform({ published: { conges: [LEAVE] }, declared: [LEAVE] });
        try {
            assert.deepEqual(await deactivate.execute(), { deactivated: [], failures: [] });
            assert.equal(running.has('conges'), true);
            assert.equal(await records.deactivationOf('conges'), undefined);
        } finally {
            await cleanUp();
        }
    });

    it('deactivates an agent only once', async () => {
        const { deactivate, cleanUp } = await platform({ published: { conges: [LEAVE] }, declared: [] });
        try {
            await deactivate.execute();
            assert.deepEqual((await deactivate.execute()).deactivated, []);
        } finally {
            await cleanUp();
        }
    });

    it('keeps no reason when the deployer cannot withdraw the agent, to try again', async () => {
        const { deactivate, records, cleanUp } = await platform({ published: { conges: [LEAVE] }, declared: [], stuck: ['conges'] });
        try {
            assert.deepEqual(await deactivate.execute(), { deactivated: [], failures: [{ name: 'conges', reason: "deployer d'agents injoignable" }] });
            assert.equal(await records.deactivationOf('conges'), undefined);
            assert.deepEqual([...(await records.published()).keys()], ['conges']);
        } finally {
            await cleanUp();
        }
    });

    it('withdraws the other agents when the deployer cannot withdraw one', async () => {
        const { deactivate, running, cleanUp } = await platform({ published: { aaa: [LEAVE], conges: [LEAVE] }, declared: [], stuck: ['aaa'] });
        try {
            const round = await deactivate.execute();
            assert.deepEqual(round.deactivated, ['conges']);
            assert.deepEqual(
                round.failures.map(failure => failure.name),
                ['aaa']
            );
            assert.equal(running.has('conges'), false);
        } finally {
            await cleanUp();
        }
    });

    it('keeps an agent republished without the withdrawn tool while the round ran', async () => {
        const { deactivate, records, running, cleanUp } = await platform({
            published: { conges: [LEAVE] },
            declared: [PAYROLL],
            meanwhile: (records, lock) => lock.run('conges', () => records.recordPublished('conges', [PAYROLL]))
        });
        try {
            assert.deepEqual((await deactivate.execute()).deactivated, []);
            assert.equal(running.has('conges'), true);
            assert.deepEqual(await records.toolsOf('conges'), [PAYROLL]);
        } finally {
            await cleanUp();
        }
    });

    it('writes nothing back for an agent deleted while the round ran', async () => {
        const { deactivate, records, cleanUp } = await platform({
            published: { conges: [LEAVE] },
            declared: [],
            meanwhile: (records, lock) => lock.run('conges', () => records.forget('conges'))
        });
        try {
            assert.deepEqual((await deactivate.execute()).deactivated, []);
            assert.equal(await records.isKept('conges'), false);
        } finally {
            await cleanUp();
        }
    });

    it('forgets the reason once the agent is published again', async () => {
        const { deactivate, records, cleanUp } = await platform({ published: { conges: [LEAVE] }, declared: [] });
        try {
            await deactivate.execute();
            await records.recordPublished('conges', []);
            assert.equal(await records.deactivationOf('conges'), undefined);
        } finally {
            await cleanUp();
        }
    });
});
