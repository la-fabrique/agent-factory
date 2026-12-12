import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import { VolumePublicationRecords } from '../src/modules/publication/adapters/volume-publication-records.ts';
import { DeactivateAgents, type PublishedTool } from '../src/modules/publication/index.ts';

const LEAVE: PublishedTool = { name: 'leave-balances', title: 'Leave balances' };
const PAYROLL: PublishedTool = { name: 'payroll-data', title: 'Payroll data' };
const prepared = (...tools: PublishedTool[]): CompanyTool[] => tools.map(tool => ({ ...tool, description: tool.title, toolset: {}, teams: [] }));

// Records kept on a temporary volume; deployer and ready marks in memory.
async function platform(options: { published: Record<string, PublishedTool[]>; prepared: CompanyTool[]; deployerDown?: boolean }) {
    const dir = await mkdtemp(join(tmpdir(), 'publication-records-'));
    const records = new VolumePublicationRecords(dir);
    for (const [name, tools] of Object.entries(options.published)) await records.recordPublished(name, tools);
    const running = new Set(Object.keys(options.published));
    const ready = new Set(Object.keys(options.published));
    const deactivate = new DeactivateAgents({
        records,
        catalog: { list: async () => options.prepared },
        deployer: {
            deploy: async () => {},
            withdraw: async name => {
                if (options.deployerDown) throw new Error("deployer d'agents injoignable");
                running.delete(name);
            }
        },
        readyMarks: {
            erase: async name => {
                ready.delete(name);
            }
        }
    });
    return { deactivate, records, running, ready, cleanUp: () => rm(dir, { recursive: true, force: true }) };
}

describe('deactivate the agents whose tool the IT withdrew', () => {
    it('withdraws the agent from the chat, makes it a draft and keeps why', async () => {
        const { deactivate, records, running, ready, cleanUp } = await platform({ published: { conges: [LEAVE] }, prepared: prepared(PAYROLL) });
        try {
            assert.deepEqual(await deactivate.execute(), ['conges']);
            assert.equal(running.has('conges'), false);
            assert.equal(ready.has('conges'), false);
            assert.match((await records.deactivationOf('conges')) ?? '', /« Leave balances »/);
        } finally {
            await cleanUp();
        }
    });

    it('keeps the agent whose tools the IT still prepares', async () => {
        const { deactivate, records, running, cleanUp } = await platform({ published: { conges: [LEAVE] }, prepared: prepared(LEAVE) });
        try {
            assert.deepEqual(await deactivate.execute(), []);
            assert.equal(running.has('conges'), true);
            assert.equal(await records.deactivationOf('conges'), undefined);
        } finally {
            await cleanUp();
        }
    });

    it('deactivates an agent only once', async () => {
        const { deactivate, cleanUp } = await platform({ published: { conges: [LEAVE] }, prepared: [] });
        try {
            await deactivate.execute();
            assert.deepEqual(await deactivate.execute(), []);
        } finally {
            await cleanUp();
        }
    });

    it('keeps no reason when the deployer cannot withdraw the agent, to try again', async () => {
        const { deactivate, records, cleanUp } = await platform({ published: { conges: [LEAVE] }, prepared: [], deployerDown: true });
        try {
            await assert.rejects(deactivate.execute(), /injoignable/);
            assert.equal(await records.deactivationOf('conges'), undefined);
            assert.deepEqual([...(await records.published()).keys()], ['conges']);
        } finally {
            await cleanUp();
        }
    });

    it('forgets the reason once the agent is published again', async () => {
        const { deactivate, records, cleanUp } = await platform({ published: { conges: [LEAVE] }, prepared: [] });
        try {
            await deactivate.execute();
            await records.recordPublished('conges', []);
            assert.equal(await records.deactivationOf('conges'), undefined);
        } finally {
            await cleanUp();
        }
    });
});
