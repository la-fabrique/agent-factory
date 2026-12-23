import { readFile } from 'node:fs/promises';
import { Pool, type PoolClient } from 'pg';

/** The database roles of the components that create an agent's files themselves; each reads only its own view. */
export type AgentFilesReaders = { deployer: string; evaluator?: string };

const CONNECTION_TIMEOUT_MS = 5000;

/** Connects to the factory's database and prepares it. */
export async function openDatabase(connectionString: string, readers: AgentFilesReaders): Promise<Pool> {
    const pool = createPool({ connectionString, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS });
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    await inTransaction(pool, async client => {
        // Several factories may start at once on an empty database.
        await client.query('SELECT pg_advisory_xact_lock(1, 0)');
        await client.query(schema);
        await grantReading(client, 'published_version_files', readers.deployer);
        if (readers.evaluator !== undefined) await grantReading(client, 'draft_files', readers.evaluator);
    });
    return pool;
}

/** Without these listeners, a connection the database closes between two queries would stop the process; the next query
 * on it fails anyway. */
export function createPool(config: { connectionString: string; connectionTimeoutMillis?: number }): Pool {
    const pool = new Pool(config);
    pool.on('error', error => console.error(`factory-api : connexion à la base perdue : ${error.message}`));
    pool.on('connect', client => client.on('error', () => {}));
    return pool;
}

// GRANT takes no parameter: the names go through settings of the transaction, quoted by the database itself.
async function grantReading(client: PoolClient, view: string, role: string): Promise<void> {
    await client.query("SELECT set_config('factory.view', $1, true), set_config('factory.reader', $2, true)", [view, role]);
    await client.query(`DO $$ BEGIN
        EXECUTE format('GRANT USAGE ON SCHEMA agent_files_v1 TO %I', current_setting('factory.reader'));
        EXECUTE format('GRANT SELECT ON agent_files_v1.%I TO %I', current_setting('factory.view'), current_setting('factory.reader'));
    END $$`);
}

/** All of what the task writes is kept, or none of it. */
async function inTransaction<T>(pool: Pool, task: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await pool.connect();
    let committed = false;
    try {
        await client.query('BEGIN');
        const result = await task(client);
        await client.query('COMMIT');
        committed = true;
        return result;
    } finally {
        // After a failure the connection is closed, not reused: the database then rolls the transaction back.
        client.release(!committed);
    }
}

/** A transaction no other write on the same agent overlaps, even from another factory, and even before the agent exists. */
export function writingAgent<T>(pool: Pool, name: string, task: (client: PoolClient) => Promise<T>): Promise<T> {
    return inTransaction(pool, async client => {
        await client.query('SELECT pg_advisory_xact_lock(2, hashtext($1))', [name]);
        return task(client);
    });
}
