import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { type AddressInfo, connect, createServer } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { DatabaseError, Pool } from 'pg';
import { PostgresBackupRepositories } from '../src/modules/backups/adapters/postgres-backup-repositories.ts';
import { PostgresAgentLocks } from '../src/modules/workspaces/adapters/postgres-agent-locks.ts';
import { connectOnceReachable, openDatabase } from '../src/modules/workspaces/adapters/postgres-database.ts';
import { PostgresPublicationRecords } from '../src/modules/workspaces/adapters/postgres-publication-records.ts';
import { PostgresWorkspaces } from '../src/modules/workspaces/adapters/postgres-workspaces.ts';
import { AgentWorkspaces } from '../src/modules/workspaces/index.ts';
import { digestOf } from '../src/shared/digest.ts';

// Given by scripts/factory-database-test.sh, which starts an empty database; without it these tests are skipped.
const databaseUrl = process.env.TEST_DATABASE_URL ?? '';
const CONTRACT = new URL('../../../design/architecture/contracts/agent-files.v1.sql', import.meta.url);
const READERS = { deployer: 'agent_deployer', evaluator: 'agent-evaluator' };

const urlOf = (changes: Partial<Pick<URL, 'username' | 'pathname' | 'host'>>): string => Object.assign(new URL(databaseUrl), changes).href;

const NO_FILES = new Map<string, string>();

type Factory = { pool: Pool; storage: PostgresWorkspaces; workspaces: AgentWorkspaces; records: PostgresPublicationRecords; locks: PostgresAgentLocks };

async function startFactory(): Promise<Factory> {
    const pool = await openDatabase(databaseUrl, READERS);
    const storage = new PostgresWorkspaces(pool);
    return {
        pool,
        storage,
        workspaces: new AgentWorkspaces(storage),
        records: new PostgresPublicationRecords(pool),
        locks: new PostgresAgentLocks(databaseUrl)
    };
}

describe('agents kept in PostgreSQL', { skip: databaseUrl === '' }, () => {
    let admin: Pool;
    let factory: Factory;
    let other: Factory;
    let agents = 0;
    const newAgent = () => `agent-${++agents}`;

    before(async () => {
        admin = new Pool({ connectionString: databaseUrl });
        await admin.query('CREATE ROLE agent_deployer LOGIN');
        await admin.query('CREATE ROLE "agent-evaluator" LOGIN');
        // Two factories start at once on the empty database.
        [factory, other] = await Promise.all([startFactory(), startFactory()]);
    });

    after(async () => {
        await Promise.all([factory, other].flatMap(({ pool, locks }) => [pool.end(), locks.close()]));
        await admin.end();
    });

    /** An agent with a draft, a published version, a ready mark, an evaluation and a publication. */
    async function publishedAgent(): Promise<string> {
        const name = newAgent();
        await factory.workspaces.saveDefinition(name, 'v1');
        await factory.workspaces.markReady(name, digestOf('v1'));
        await factory.workspaces.freezeVersion(name, digestOf('v1'));
        await factory.workspaces.writeEvaluation(name, '{}');
        await factory.records.recordPublished(name, [{ name: 'leave', title: 'Leave' }], digestOf('v1'));
        return name;
    }

    it('gives every file of an agent as written, none for one just started, nothing for an unknown one', async () => {
        const name = newAgent();
        await factory.storage.create(name, NO_FILES);
        assert.deepEqual(await factory.workspaces.filesOf(name), new Map());
        await factory.storage.write(name, 'need.md', '\ufeffCongés\r\n');
        assert.deepEqual(await factory.workspaces.filesOf(name), new Map([['need.md', '\ufeffCongés\r\n']]));
        assert.equal(await factory.workspaces.filesOf(newAgent()), undefined);
    });

    it('keeps the backup repositories by name, the last address given to each', async () => {
        const repositories = new PostgresBackupRepositories(factory.pool);
        await repositories.save({ name: 'hr-agents', host: 'github', address: 'https://github.com/acme/old' });
        const hrAgents = { name: 'hr-agents', host: 'github', address: 'https://github.com/acme/hr-agents' } as const;
        await repositories.save(hrAgents);
        assert.deepEqual(await repositories.list(), [hrAgents]);
        assert.deepEqual(await repositories.find('hr-agents'), hrAgents);
        assert.deepEqual([await repositories.remove('hr-agents'), await repositories.remove('hr-agents')], [true, false]);
    });

    const versionsOf = async (name: string) =>
        (
            await admin.query<{ digest: string; path: string }>(
                'SELECT digest, path FROM agent_files_v1.published_version_files WHERE agent = $1 ORDER BY path',
                [name]
            )
        ).rows;

    async function keptOf(name: string) {
        return {
            uid: await factory.storage.uidOf(name),
            files: await factory.storage.files(name),
            ready: await factory.storage.readyDigestOf(name),
            evaluation: await factory.storage.lastEvaluation(name),
            tools: await factory.records.toolsOf(name),
            versions: await versionsOf(name),
            deleted: await factory.storage.isDeleted(name)
        };
    }

    describe('deleting an agent', () => {
        it('removes all that is kept of it', async () => {
            const name = await publishedAgent();
            await factory.workspaces.delete(name);
            assert.deepEqual(await keptOf(name), {
                uid: undefined,
                files: undefined,
                ready: undefined,
                evaluation: undefined,
                tools: undefined,
                versions: [],
                deleted: true
            });
        });

        it('keeps all of it when the deletion stops in the middle', async () => {
            const name = await publishedAgent();
            const whole = await keptOf(name);
            // The connection is cut once the agent's row and its draft are gone, as a stop of the factory would.
            await admin.query(`CREATE FUNCTION public.cut() RETURNS trigger LANGUAGE plpgsql AS
                $$ BEGIN PERFORM pg_terminate_backend(pg_backend_pid()); RETURN OLD; END $$`);
            await admin.query('CREATE TRIGGER cut BEFORE DELETE ON factory.published_version_files FOR EACH ROW EXECUTE FUNCTION public.cut()');
            try {
                await assert.rejects(factory.workspaces.delete(name));
            } finally {
                await admin.query('DROP FUNCTION public.cut CASCADE');
            }
            assert.deepEqual(await keptOf(name), whole);
            await factory.workspaces.delete(name);
            assert.equal(await factory.storage.uidOf(name), undefined);
        });

        it('gives a new uid to an agent started again under the same name', async () => {
            const name = newAgent();
            await factory.storage.create(name, NO_FILES);
            const uid = await factory.storage.uidOf(name);
            await factory.storage.delete(name);
            assert.equal(await factory.storage.create(name, NO_FILES), true);
            assert.notEqual(await factory.storage.uidOf(name), uid);
            assert.equal(await factory.storage.isDeleted(name), false);
        });

        it('leaves the other agents as they were', async () => {
            const [name, kept] = [await publishedAgent(), await publishedAgent()];
            const whole = await keptOf(kept);
            await factory.workspaces.markReady(name, 'changed');
            await factory.workspaces.writeEvaluation(name, 'changed');
            await factory.records.recordDeactivated(name, 'withdrawn');
            await factory.workspaces.delete(name);
            assert.deepEqual(await keptOf(kept), whole);
        });
    });

    describe('two factories at once', () => {
        it('start only one agent under a name', async () => {
            const name = newAgent();
            const started = await Promise.all([
                factory.storage.create(name, NO_FILES),
                other.storage.create(name, NO_FILES),
                factory.storage.create(name, NO_FILES)
            ]);
            assert.equal(started.filter(Boolean).length, 1);
        });

        it('never bring back an agent deleted while its files are written', async () => {
            const name = newAgent();
            await factory.storage.create(name, NO_FILES);
            const writes = Array.from({ length: 20 }, (_, index) => other.storage.write(name, `${index}.md`, 'x'));
            await Promise.all([factory.storage.delete(name), ...writes]);
            assert.equal(await factory.storage.uidOf(name), undefined);
            assert.deepEqual(await other.storage.write(name, 'late.md', 'x'), { status: 'deleted' });
        });

        it('run the tasks on one agent one after the other, more of them than there are connections', async () => {
            const name = newAgent();
            let running = 0;
            const task = async () => {
                assert.equal(++running, 1);
                await factory.storage.names();
                await new Promise(resolve => setTimeout(resolve, 5));
                running--;
            };
            await Promise.all(Array.from({ length: 30 }, (_, index) => (index % 2 === 0 ? factory : other).locks.run(name, task)));
        });

        it('free the agent when its task fails', async () => {
            const name = newAgent();
            let attempts = 0;
            const failing = () => {
                attempts++;
                return Promise.reject(new Error('refused'));
            };
            await assert.rejects(factory.locks.run(name, failing), /refused/);
            assert.equal(attempts, 1);
            assert.equal(await other.locks.run(name, async () => 'free'), 'free');
        });
    });

    describe('the lock of an agent', () => {
        const cutLockOf = (name: string) =>
            admin.query("SELECT pg_terminate_backend(pid) FROM pg_locks WHERE locktype = 'advisory' AND classid = 3 AND objid = hashtext($1)::oid", [name]);

        // Well before the default heartbeat, which would tell of the loss much later.
        const lossOf = (held: AbortSignal) =>
            new Promise<void>((resolve, reject) => {
                if (held.aborted) return resolve();
                held.addEventListener('abort', () => resolve(), { once: true });
                setTimeout(() => reject(new Error('still held')), 2000).unref();
            });

        it('leaves the other agents free, however many tasks wait for it', async () => {
            const locks = new PostgresAgentLocks(databaseUrl, { max: 2 });
            const [busy, free] = [newAgent(), newAgent()];
            const { promise: published, resolve: publish } = Promise.withResolvers<void>();
            try {
                const waiting = Array.from({ length: 10 }, () => locks.run(busy, () => published));
                assert.equal(await locks.run(free, async () => 'free'), 'free');
                publish();
                await Promise.all(waiting);
            } finally {
                publish();
                await locks.close();
            }
        });

        it('starts over, under a new lock, the task that lost it', async () => {
            const name = newAgent();
            let attempts = 0;
            const written = await factory.locks.run(name, async held => {
                if (++attempts === 1) {
                    await cutLockOf(name);
                    await lossOf(held);
                }
                held.throwIfAborted();
                return 'written';
            });
            assert.deepEqual([written, attempts], ['written', 2]);
        });

        it('is lost when the database no longer answers, without a word that the connection is cut', async () => {
            const { hostname, port } = new URL(databaseUrl);
            let silent = false;
            const relay = createServer(socket => {
                const upstream = connect(Number(port), hostname);
                for (const end of [socket, upstream]) end.on('error', () => {});
                socket.on('data', data => silent || upstream.write(data)).on('close', () => upstream.destroy());
                upstream.on('data', data => silent || socket.write(data));
            });
            await new Promise<void>(resolve => relay.listen(0, '127.0.0.1', resolve));
            const locks = new PostgresAgentLocks(urlOf({ host: `127.0.0.1:${(relay.address() as AddressInfo).port}` }), { heartbeatMs: 20 });
            let attempts = 0;
            try {
                await locks.run(newAgent(), async held => {
                    if (++attempts > 1) return;
                    silent = true;
                    await lossOf(held);
                    silent = false;
                    held.throwIfAborted();
                });
                assert.equal(attempts, 2);
            } finally {
                await locks.close();
                relay.close();
            }
        });

        it('is still held after several heartbeats, then given back', async () => {
            const locks = new PostgresAgentLocks(databaseUrl, { heartbeatMs: 5 });
            const name = newAgent();
            try {
                await locks.run(name, async held => {
                    await new Promise(resolve => setTimeout(resolve, 100));
                    held.throwIfAborted();
                });
                assert.equal(await other.locks.run(name, async () => 'free'), 'free');
            } finally {
                await locks.close();
            }
        });
    });

    describe('opening the database', () => {
        it('waits for a database that is not reachable yet', async () => {
            const { hostname, port } = new URL(databaseUrl);
            const relay = createServer(socket => {
                const upstream = connect(Number(port), hostname);
                for (const end of [socket, upstream]) end.on('error', () => {});
                socket.pipe(upstream).pipe(socket);
            });
            const listen = (on: number) => new Promise<void>(resolve => relay.listen(on, '127.0.0.1', resolve));
            await listen(0);
            const relayPort = (relay.address() as AddressInfo).port;
            await new Promise(resolve => relay.close(resolve));
            const opening = openDatabase(urlOf({ host: `127.0.0.1:${relayPort}` }), READERS);
            await new Promise(resolve => setTimeout(resolve, 300));
            await listen(relayPort);
            await (await opening).end();
            await new Promise(resolve => relay.close(resolve));
        });

        it('waits for a database that is starting', async () => {
            const starting = Object.assign(new DatabaseError('the database system is starting up', 0, 'error'), { code: '57P03' });
            let refusals = 0;
            const pool = { connect: () => (++refusals === 1 ? Promise.reject(starting) : admin.connect()) };
            const askedAt = Date.now();
            (await connectOnceReachable(pool as unknown as Pool)).release();
            assert.equal(refusals, 2);
            assert.ok(Date.now() - askedAt >= 900);
        });

        it('outlives the connections the database closes', async () => {
            const pool = await openDatabase(databaseUrl, READERS);
            const { rows } = await pool.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
            const closed = new Promise(resolve => pool.once('remove', resolve));
            await admin.query('SELECT pg_terminate_backend($1)', [rows[0]?.pid]);
            await closed;
            assert.equal((await pool.query('SELECT 1')).rowCount, 1);
            await pool.end();
        });

        it('fails when the database stays unreachable', async () => {
            await assert.rejects(openDatabase(urlOf({ host: '127.0.0.1:1' }), READERS, 0), /ECONNREFUSED/);
        });

        it('fails at once when the database refuses the factory', async () => {
            await assert.rejects(openDatabase(urlOf({ pathname: '/missing' }), READERS), /does not exist/);
        });
    });

    describe('files', () => {
        it('gives back the text written, and replaces it', async () => {
            const name = newAgent();
            const text = 'Congés \u{1F334}\0\n';
            await factory.storage.write(name, 'scripts/leave.sh', 'echo');
            await factory.storage.write(name, 'scripts/leave.sh', text);
            assert.equal(await factory.storage.read(name, 'scripts/leave.sh'), text);
            assert.deepEqual(await factory.storage.files(name), ['scripts/leave.sh']);
            assert.equal(await factory.storage.read(name, 'scripts/other.sh'), undefined);
        });

        it('lists the agents by name', async () => {
            for (const name of ['zoe', 'abel']) await factory.storage.create(name, NO_FILES);
            const names = await factory.storage.names();
            assert.ok(names.includes('zoe') && names.includes('abel'));
            assert.deepEqual(names, names.toSorted());
        });

        it('tells an agent without a file from an unknown one', async () => {
            const name = newAgent();
            assert.equal(await factory.storage.files(name), undefined);
            await factory.storage.create(name, NO_FILES);
            assert.deepEqual(await factory.storage.files(name), []);
        });

        it('refuses a path that would be both a file and a folder', async () => {
            const name = newAgent();
            await factory.storage.write(name, 'skills/leave.md', 'x');
            assert.deepEqual(await factory.storage.write(name, 'skills', 'x'), { status: 'clash', path: 'skills/leave.md' });
            assert.deepEqual(await factory.storage.write(name, 'skills/leave.md/more', 'x'), { status: 'clash', path: 'skills/leave.md' });
            assert.deepEqual(await factory.storage.write(name, 'skills-2', 'x'), { status: 'written' });
        });
    });

    describe('published versions', () => {
        it('keeps one version per set of files, without the need', async () => {
            const [name, neighbour] = [newAgent(), newAgent()];
            await factory.storage.write(neighbour, 'AGENTS.md', 'x');
            await factory.workspaces.saveDefinition(name, 'v1');
            await factory.storage.write(name, 'need.md', 'Groups: human-resources');
            const first = await factory.workspaces.freezeVersion(name, digestOf('v1'));
            await factory.storage.write(name, 'need.md', 'Groups: it');
            assert.equal(await factory.workspaces.freezeVersion(name, digestOf('v1')), first);
            assert.deepEqual(await versionsOf(name), [{ digest: first, path: `${name}.yaml` }]);
            assert.deepEqual(await versionsOf(neighbour), []);
        });

        it('keeps a new version when a file other than the definition changed', async () => {
            const name = newAgent();
            await factory.workspaces.saveDefinition(name, 'v1');
            const first = await factory.workspaces.freezeVersion(name, digestOf('v1'));
            await factory.storage.write(name, 'scripts/leave.sh', 'echo');
            assert.notEqual(await factory.workspaces.freezeVersion(name, digestOf('v1')), first);
            assert.equal((await versionsOf(name)).length, 3);
        });

        it('keeps nothing when the definition is no longer the one declared ready', async () => {
            const name = newAgent();
            await factory.workspaces.saveDefinition(name, 'v2');
            await assert.rejects(factory.workspaces.freezeVersion(name, digestOf('v1')), /définition a changé/);
            assert.deepEqual(await versionsOf(name), []);
            const started = newAgent();
            await factory.storage.create(started, NO_FILES);
            await assert.rejects(factory.workspaces.freezeVersion(started, digestOf('v1')), /définition a changé/);
        });
    });

    describe('publications', () => {
        it('keeps the ready mark, the evaluation and the last publication of an agent', async () => {
            const name = await publishedAgent();
            const { ready, evaluation, tools } = await keptOf(name);
            assert.deepEqual({ ready, evaluation, tools }, { ready: digestOf('v1'), evaluation: '{}', tools: [{ name: 'leave', title: 'Leave' }] });
            assert.equal(await factory.records.publishedDigestOf(name), digestOf('v1'));
            assert.deepEqual([await factory.records.isKept(name), await factory.records.isKept(newAgent())], [true, false]);
            await factory.records.recordPublished(name, [], digestOf('v2'));
            assert.equal(await factory.records.publishedDigestOf(name), digestOf('v2'));
            await factory.workspaces.eraseReady(name);
            assert.equal(await factory.storage.readyDigestOf(name), undefined);
        });

        it('makes a deactivated agent a draft again, with the reason, until it is published again', async () => {
            const name = await publishedAgent();
            await factory.records.recordDeactivated(name, 'withdrawn');
            assert.equal(await factory.records.deactivationOf(name), 'withdrawn');
            assert.equal(await factory.records.toolsOf(name), undefined);
            assert.equal(await factory.records.publishedDigestOf(name), undefined);
            assert.equal(await factory.storage.readyDigestOf(name), undefined);
            assert.equal((await factory.records.published()).has(name), false);
            await factory.records.recordPublished(name, []);
            assert.equal(await factory.records.deactivationOf(name), undefined);
            assert.deepEqual((await factory.records.published()).get(name), []);
            assert.equal(await factory.records.publishedDigestOf(name), undefined);
        });
    });

    describe('the contract with the agent deployer and the evaluator', () => {
        const COLUMNS = `SELECT table_name, column_name, data_type FROM information_schema.columns
            WHERE table_schema = 'agent_files_v1' ORDER BY table_name, column_name`;

        it('is kept by the views', async () => {
            await admin.query('CREATE DATABASE contract');
            const contract = new Pool({ connectionString: urlOf({ pathname: '/contract' }) });
            try {
                await contract.query(await readFile(CONTRACT, 'utf8'));
                const expected = (await contract.query(COLUMNS)).rows;
                assert.ok(expected.length > 0);
                const served = (await admin.query(COLUMNS)).rows.map(row => JSON.stringify(row));
                for (const column of expected) assert.ok(served.includes(JSON.stringify(column)), JSON.stringify(column));
            } finally {
                await contract.end();
            }
        });

        it('gives the content of the files', async () => {
            const name = await publishedAgent();
            const DRAFT = 'SELECT content FROM agent_files_v1.draft_files WHERE agent = $1';
            const PUBLISHED = 'SELECT content FROM agent_files_v1.published_version_files WHERE agent = $1';
            for (const query of [DRAFT, PUBLISHED])
                assert.equal((await admin.query<{ content: Buffer }>(query, [name])).rows[0]?.content.toString(), 'v1', query);
        });

        it('no longer lets a detached or replaced reader read the agents', async () => {
            await admin.query('CREATE ROLE former_deployer LOGIN');
            const canRead = async (role: string, view: string) =>
                (await admin.query<{ can: boolean }>('SELECT has_table_privilege($1, $2, $3) AS can', [role, `agent_files_v1.${view}`, 'SELECT'])).rows[0]?.can;
            try {
                await (await openDatabase(databaseUrl, { deployer: 'former_deployer' })).end();
                assert.equal(await canRead('former_deployer', 'published_version_files'), true);
                assert.equal(await canRead(READERS.evaluator, 'draft_files'), false);
            } finally {
                await (await openDatabase(databaseUrl, READERS)).end();
            }
            assert.equal(await canRead('former_deployer', 'published_version_files'), false);
            assert.equal(await canRead(READERS.deployer, 'published_version_files'), true);
            assert.equal(await canRead(READERS.evaluator, 'draft_files'), true);
        });

        for (const [username, own, others] of [
            [READERS.deployer, 'published_version_files', 'draft_files'],
            [READERS.evaluator, 'draft_files', 'published_version_files']
        ] as const) {
            it(`lets ${username} read ${own} and nothing else`, async () => {
                const reader = new Pool({ connectionString: urlOf({ username }) });
                const can = async (table: string, right: string) =>
                    (await reader.query<{ can: boolean }>('SELECT has_table_privilege($1, $2) AS can', [table, right])).rows[0]?.can;
                try {
                    assert.equal(await can(`agent_files_v1.${own}`, 'SELECT'), true);
                    for (const right of ['INSERT', 'UPDATE', 'DELETE']) assert.equal(await can(`agent_files_v1.${own}`, right), false, right);
                    assert.equal(await can(`agent_files_v1.${others}`, 'SELECT'), false);
                    await assert.rejects(reader.query('SELECT FROM factory.agents'), /permission denied/);
                } finally {
                    await reader.end();
                }
            });
        }
    });
});
