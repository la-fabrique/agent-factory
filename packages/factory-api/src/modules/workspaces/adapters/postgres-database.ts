import { readFile } from 'node:fs/promises';
import { DatabaseError, Pool, type PoolClient, type PoolConfig } from 'pg';

/** The database roles of the components that create an agent's files themselves; each reads only its own view. */
export type AgentFilesReaders = { deployer: string; evaluator?: string };

export const CONNECTION_TIMEOUT_MS = 5000;
// A database restarting with its host, or failing over, is back within that time.
const REACHABLE_WITHIN_MS = 60_000;
const RETRY_MS = 1000;

/** Connects to the factory's database, waiting for it when it is not reachable yet, and prepares it. */
export async function openDatabase(connectionString: string, readers: AgentFilesReaders, reachableWithinMs = REACHABLE_WITHIN_MS): Promise<Pool> {
    const pool = createPool({ connectionString, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS });
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
    (await connectOnceReachable(pool, reachableWithinMs)).release();
    await inTransaction(pool, async client => {
        // Several factories may start at once on an empty database.
        await client.query('SELECT pg_advisory_xact_lock(1, 0)');
        await client.query(schema);
        await revokeReading(client, 'published_version_files', readers.deployer);
        await revokeReading(client, 'draft_files', readers.evaluator);
        await grantReading(client, 'published_version_files', readers.deployer);
        if (readers.evaluator !== undefined) await grantReading(client, 'draft_files', readers.evaluator);
    });
    return pool;
}

/** A connection, asked again until the database is reachable. An answer such as a wrong password is final. */
export async function connectOnceReachable(pool: Pool, withinMs = REACHABLE_WITHIN_MS): Promise<PoolClient> {
    const deadline = Date.now() + withinMs;
    for (let attempt = 1; ; attempt++) {
        try {
            return await pool.connect();
        } catch (error) {
            if (isFinal(error) || Date.now() + RETRY_MS > deadline) throw error;
            if (attempt === 1) console.error(`factory-api : base injoignable, nouvel essai chaque seconde : ${error instanceof Error ? error.message : error}`);
            await new Promise(resolve => setTimeout(resolve, RETRY_MS));
        }
    }
}

// Classes 53 and 57: the database has no connection left, or is starting or stopping.
const isFinal = (error: unknown): boolean => error instanceof DatabaseError && !/^5[37]/.test(error.code ?? '');

/** Without these listeners, a connection the database closes between two queries would stop the process; the next query
 * on it fails anyway. */
export function createPool(config: PoolConfig): Pool {
    const pool = new Pool(config);
    pool.on('error', error => console.error(`factory-api : connexion à la base perdue : ${error.message}`));
    pool.on('connect', client => client.on('error', () => {}));
    return pool;
}

// A reader replaced or detached since the last start would keep reading the agents.
async function revokeReading(client: PoolClient, view: string, exceptRole: string | undefined): Promise<void> {
    await client.query("SELECT set_config('factory.view', $1, true), set_config('factory.reader', $2, true)", [view, exceptRole ?? '']);
    await client.query(`DO $$ DECLARE former name; BEGIN
        FOR former IN
            SELECT DISTINCT r.rolname FROM pg_class c CROSS JOIN aclexplode(c.relacl) a JOIN pg_roles r ON r.oid = a.grantee
            WHERE c.oid = format('agent_files_v1.%I', current_setting('factory.view'))::regclass
                AND r.oid <> c.relowner AND r.rolname <> current_setting('factory.reader')
        LOOP
            EXECUTE format('REVOKE ALL ON agent_files_v1.%I FROM %I CASCADE', current_setting('factory.view'), former);
        END LOOP;
    END $$`);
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
