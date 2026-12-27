import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DeactivateAgents, type PublicationRecords, type PublishedTool } from '../src/modules/publication/index.ts';
import { InMemoryLocks } from '../src/modules/workspaces/adapters/in-memory-locks.ts';
import { lockLostAtCheck } from './lost-lock.ts';

const LEAVE: PublishedTool = { name: 'leave-balances', title: 'Leave balances' };
const PAYROLL: PublishedTool = { name: 'payroll-data', title: 'Payroll data' };

type Options = {
    published: Record<string, PublishedTool[]>;
    /** The company tools the registry still holds. */
    declared: PublishedTool[];
    /** Agents the deployer cannot withdraw. */
    stuck?: string[];
    lostAtCheck?: number;
    /** Runs while the round withdraws the agent, as a publication or deletion arriving at that moment would. */
    meanwhile?: (platform: { records: PublicationRecords; forget: (name: string) => void; lock: InMemoryLocks }) => Promise<void>;
};

// Everything in memory: an agent is a draft again once its deactivation is recorded.
async function platform(options: Options) {
    const kept = new Map<string, { tools: PublishedTool[] } | { deactivation: string }>();
    const ready = new Set(Object.keys(options.published));
    const toolsOf = (name: string) => {
        const record = kept.get(name);
        return record !== undefined && 'tools' in record ? record.tools : undefined;
    };
    const records: PublicationRecords = {
        recordPublished: async (name, tools) => {
            kept.set(name, { tools });
        },
        published: async () => new Map([...kept.keys()].flatMap(name => (toolsOf(name) === undefined ? [] : [[name, toolsOf(name) ?? []]]))),
        toolsOf: async name => toolsOf(name),
        recordDeactivated: async (name, reason) => {
            ready.delete(name);
            kept.set(name, { deactivation: reason });
        },
        deactivationOf: async name => {
            const record = kept.get(name);
            return record !== undefined && 'deactivation' in record ? record.deactivation : undefined;
        },
        isKept: async name => kept.has(name)
    };
    const forget = (name: string) => {
        kept.delete(name);
    };
    for (const [name, tools] of Object.entries(options.published)) await records.recordPublished(name, tools);
    const running = new Set(Object.keys(options.published));
    const lock = new InMemoryLocks();
    const deactivate = new DeactivateAgents({
        records,
        declared: {
            names: async () => {
                const names = new Set(options.declared.map(tool => tool.name));
                await options.meanwhile?.({ records, forget, lock });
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
        lock: options.lostAtCheck === undefined ? lock : lockLostAtCheck(options.lostAtCheck)
    });
    return { deactivate, records, running, ready };
}

describe('deactivate the agents whose tool the IT withdrew', () => {
    it('withdraws the agent from the chat, makes it a draft and keeps why', async () => {
        const { deactivate, records, running, ready } = await platform({ published: { conges: [LEAVE] }, declared: [PAYROLL] });
        assert.deepEqual(await deactivate.execute(), { deactivated: ['conges'], failures: [] });
        assert.equal(running.has('conges'), false);
        assert.equal(ready.has('conges'), false);
        assert.match((await records.deactivationOf('conges')) ?? '', /« Leave balances »/);
    });

    it('keeps the agent whose tools the registry still holds', async () => {
        const { deactivate, records, running } = await platform({ published: { conges: [LEAVE] }, declared: [LEAVE] });
        assert.deepEqual(await deactivate.execute(), { deactivated: [], failures: [] });
        assert.equal(running.has('conges'), true);
        assert.equal(await records.deactivationOf('conges'), undefined);
    });

    it('deactivates an agent only once', async () => {
        const { deactivate } = await platform({ published: { conges: [LEAVE] }, declared: [] });
        await deactivate.execute();
        assert.deepEqual((await deactivate.execute()).deactivated, []);
    });

    it('keeps no reason when the deployer cannot withdraw the agent, to try again', async () => {
        const { deactivate, records } = await platform({ published: { conges: [LEAVE] }, declared: [], stuck: ['conges'] });
        assert.deepEqual(await deactivate.execute(), { deactivated: [], failures: [{ name: 'conges', reason: "deployer d'agents injoignable" }] });
        assert.equal(await records.deactivationOf('conges'), undefined);
        assert.deepEqual([...(await records.published()).keys()], ['conges']);
    });

    it('withdraws the other agents when the deployer cannot withdraw one', async () => {
        const { deactivate, running } = await platform({ published: { aaa: [LEAVE], conges: [LEAVE] }, declared: [], stuck: ['aaa'] });
        const round = await deactivate.execute();
        assert.deepEqual(round.deactivated, ['conges']);
        assert.deepEqual(
            round.failures.map(failure => failure.name),
            ['aaa']
        );
        assert.equal(running.has('conges'), false);
    });

    it('keeps an agent republished without the withdrawn tool while the round ran', async () => {
        const { deactivate, records, running } = await platform({
            published: { conges: [LEAVE] },
            declared: [PAYROLL],
            meanwhile: ({ records, lock }) => lock.run('conges', () => records.recordPublished('conges', [PAYROLL]))
        });
        assert.deepEqual((await deactivate.execute()).deactivated, []);
        assert.equal(running.has('conges'), true);
        assert.deepEqual(await records.toolsOf('conges'), [PAYROLL]);
    });

    it('writes nothing back for an agent deleted while the round ran', async () => {
        const { deactivate, records } = await platform({
            published: { conges: [LEAVE] },
            declared: [],
            meanwhile: ({ forget, lock }) => lock.run('conges', async () => forget('conges'))
        });
        assert.deepEqual(await deactivate.execute(), { deactivated: [], failures: [] });
        assert.equal(await records.isKept('conges'), false);
    });

    it('names every tool withdrawn, in the plural only when there are several', async () => {
        const reasonFor = async (tools: PublishedTool[]) => {
            const { deactivate, records } = await platform({ published: { conges: tools }, declared: [] });
            await deactivate.execute();
            return records.deactivationOf('conges');
        };
        assert.equal(await reasonFor([LEAVE]), 'the IT withdrew the tool « Leave balances »: build the agent again without it');
        assert.equal(await reasonFor([LEAVE, PAYROLL]), 'the IT withdrew the tools « Leave balances », « Payroll data »: build the agent again without them');
    });

    for (const [lostAtCheck, running] of [
        [1, true],
        [2, false]
    ] as const) {
        it(`records nothing when the lock is lost ${running ? 'before' : 'after'} the agent is withdrawn`, async () => {
            const kept = await platform({ published: { conges: [LEAVE] }, declared: [], lostAtCheck });
            assert.deepEqual((await kept.deactivate.execute()).failures, [{ name: 'conges', reason: 'lock lost' }]);
            assert.equal(kept.running.has('conges'), running);
            assert.deepEqual(await kept.records.toolsOf('conges'), [LEAVE]);
        });
    }
});
