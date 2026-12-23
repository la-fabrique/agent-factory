import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import { type PublicationRecords, type PublishedTool, TrackPublishedAgents } from '../src/modules/publication/index.ts';
import { InMemoryLocks } from '../src/modules/workspaces/adapters/in-memory-locks.ts';
import type { Json } from '../src/shared/json.ts';

const LEAVE_TOOLSET = { type: 'mcp', remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } } };
const LEAVE_BALANCES: CompanyTool = { name: 'leave-balances', title: 'Leave balances', description: '', toolset: LEAVE_TOOLSET, teams: [] };
const WITH_LEAVE_BALANCES: Json = { agents: { root: { model: 'haiku', toolsets: [LEAVE_TOOLSET] } } };

// Registry, definitions and records in memory.
function platform(options: {
    published: string[];
    owners: Record<string, 'factory' | 'other'>;
    kept?: Record<string, PublishedTool[]>;
    definition?: Json | null;
}) {
    const recorded = new Map<string, PublishedTool[]>(Object.entries(options.kept ?? {}));
    const records: PublicationRecords = {
        recordPublished: async (name, tools) => {
            recorded.set(name, tools);
        },
        published: async () => recorded,
        toolsOf: async name => recorded.get(name),
        recordDeactivated: async () => {},
        deactivationOf: async () => undefined,
        isKept: async name => recorded.has(name)
    };
    const track = new TrackPublishedAgents({
        published: { listPublished: async () => options.published.map(name => ({ name })) },
        owners: { ownerOf: async name => options.owners[name] },
        definitions: { of: async () => (options.definition === null ? undefined : WITH_LEAVE_BALANCES) },
        catalog: { list: async () => [LEAVE_BALANCES] },
        records,
        lock: new InMemoryLocks()
    });
    return { track, recorded };
}

describe('track the agents published before the factory kept their company tools', () => {
    it('records the company tools of an agent the factory published, from its last definition', async () => {
        const { track, recorded } = platform({ published: ['conges'], owners: { conges: 'factory' } });
        assert.deepEqual(await track.execute(), { tracked: ['conges'], unknown: [] });
        assert.deepEqual(recorded.get('conges'), [{ name: 'leave-balances', title: 'Leave balances' }]);
    });

    it('leaves out an agent the factory did not publish', async () => {
        const { track, recorded } = platform({ published: ['factory-builder-agent'], owners: { 'factory-builder-agent': 'other' } });
        assert.deepEqual(await track.execute(), { tracked: [], unknown: [] });
        assert.equal(recorded.size, 0);
    });

    it('names an agent whose definition the factory does not have, and records nothing of it', async () => {
        const { track, recorded } = platform({ published: ['conges'], owners: { conges: 'factory' }, definition: null });
        assert.deepEqual(await track.execute(), { tracked: [], unknown: ['conges'] });
        assert.equal(recorded.size, 0);
    });

    it('keeps what a later publication recorded', async () => {
        const { track, recorded } = platform({ published: ['conges'], owners: { conges: 'factory' }, kept: { conges: [] } });
        assert.deepEqual(await track.execute(), { tracked: [], unknown: [] });
        assert.deepEqual(recorded.get('conges'), []);
    });
});
