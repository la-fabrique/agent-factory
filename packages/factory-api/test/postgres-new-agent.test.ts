import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Pool } from 'pg';
import { openDatabase } from '../src/modules/workspaces/adapters/postgres-database.ts';
import { PostgresWorkspaces } from '../src/modules/workspaces/adapters/postgres-workspaces.ts';
import { isExecutableFile } from '../src/modules/workspaces/index.ts';

// Given by scripts/factory-database-test.sh, which starts an empty database; without it these tests are skipped.
const databaseUrl = process.env.TEST_DATABASE_URL ?? '';

describe('a new agent kept in PostgreSQL with its files', { skip: databaseUrl === '' }, () => {
    let admin: Pool;
    let pool: Pool;
    let storage: PostgresWorkspaces;

    // A database of its own: the test files run at the same time.
    before(async () => {
        admin = new Pool({ connectionString: databaseUrl });
        await admin.query('CREATE ROLE new_agent_deployer');
        await admin.query('CREATE DATABASE new_agents');
        pool = await openDatabase(Object.assign(new URL(databaseUrl), { pathname: '/new_agents' }).href, { deployer: 'new_agent_deployer' });
        storage = new PostgresWorkspaces(pool);
    });

    after(async () => {
        await pool.end();
        await admin.end();
    });

    it('keeps all its files, even under the name of a deleted agent', async () => {
        await storage.create('again', new Map([['old.md', 'x']]));
        await storage.delete('again');
        const files = new Map([
            ['docs/leave.md', ''],
            ['need.md', 'Congés \u{1F334}\0\n']
        ]);
        assert.equal(await storage.create('again', files), true);
        assert.deepEqual((await storage.files('again'))?.toSorted(), ['docs/leave.md', 'need.md']);
        assert.equal(await storage.read('again', 'need.md'), files.get('need.md'));
        assert.equal(await storage.isDeleted('again'), false);
    });

    it('changes nothing under a taken name', async () => {
        await storage.create('taken', new Map([['need.md', 'RTT']]));
        const uid = await storage.uidOf('taken');
        const others = new Map([
            ['need.md', 'x'],
            ['more.md', 'x']
        ]);
        assert.equal(await storage.create('taken', others), false);
        assert.deepEqual([await storage.uidOf('taken'), await storage.files('taken'), await storage.read('taken', 'need.md')], [uid, ['need.md'], 'RTT']);
    });

    it('tells its readers that a file is executable when its content starts with #!, and only then', async () => {
        const files = new Map([
            ['run.sh', '#!/bin/sh\n'],
            ['notes.md', 'See #!\n'],
            ['short', '#'],
            ['empty', '']
        ]);
        await storage.create('scripts', files);
        const EXECUTABLE = "SELECT path FROM agent_files_v1.draft_files WHERE agent = 'scripts' AND executable";
        assert.deepEqual((await pool.query(EXECUTABLE)).rows, [{ path: 'run.sh' }]);
        // The backups apply the same rule, outside the database.
        assert.deepEqual(
            [...files].filter(([, content]) => isExecutableFile(content)).map(([path]) => path),
            ['run.sh']
        );
    });

    it('keeps no agent when one of its files cannot be kept', async () => {
        const files = new Map([
            ['need.md', 'x'],
            ['no\0path', 'x']
        ]);
        await assert.rejects(storage.create('half', files));
        assert.equal(await storage.uidOf('half'), undefined);
    });
});
