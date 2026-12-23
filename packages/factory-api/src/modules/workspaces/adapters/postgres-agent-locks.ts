import type { Pool, PoolClient } from 'pg';
import { createPool } from './postgres-database.ts';

// Publishing, deleting and deactivating the same agent at once would undo one another (a round withdrawing an agent
// just republished, a deleted agent's record written back), even from two factories: the database holds the lock.
export class PostgresAgentLocks {
    private readonly pool: Pool;

    // Connections of its own: a lock holds one as long as a publication lasts, and those waiting for it must not take
    // the ones the publication writes with.
    constructor(connectionString: string) {
        this.pool = createPool({ connectionString });
    }

    /** Runs the tasks on one agent one after the other. */
    async run<T>(name: string, task: () => Promise<T>): Promise<T> {
        const client = await this.pool.connect();
        try {
            await client.query('SELECT pg_advisory_lock(3, hashtext($1))', [name]);
            return await task();
        } finally {
            await unlock(client, name);
        }
    }

    close(): Promise<void> {
        return this.pool.end();
    }
}

// A lock that cannot be given back goes with its connection; what the task did stands.
async function unlock(client: PoolClient, name: string): Promise<void> {
    try {
        await client.query('SELECT pg_advisory_unlock(3, hashtext($1))', [name]);
        client.release();
    } catch {
        client.release(true);
    }
}
