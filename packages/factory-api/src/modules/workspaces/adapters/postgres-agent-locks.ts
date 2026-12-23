import type { Pool, PoolClient } from 'pg';
import { InMemoryLocks } from './in-memory-locks.ts';
import { CONNECTION_TIMEOUT_MS, connectOnceReachable, createPool } from './postgres-database.ts';

// Each agent being published, deleted or deactivated holds one connection.
const MAX_LOCKED_AGENTS = 20;
// Below the idle timeout of the usual firewalls and databases.
const HEARTBEAT_MS = 10_000;

class LockLost extends Error {
    constructor(name: string) {
        super(`la connexion qui réservait l'agent « ${name} » a été perdue : réessayez`);
    }
}

// Publishing, deleting and deactivating the same agent at once would undo one another (a round withdrawing an agent
// just republished, a deleted agent's record written back), even from two factories: the database holds the lock.
export class PostgresAgentLocks {
    private readonly pool: Pool;
    // The tasks on one agent wait here first: waiting in the database, each would hold a connection other agents need.
    private readonly queue = new InMemoryLocks();
    private readonly heartbeatMs: number;

    // Connections of its own: a lock holds one as long as a publication lasts, and those waiting for it must not take
    // the ones the publication writes with.
    constructor(connectionString: string, { max = MAX_LOCKED_AGENTS, heartbeatMs = HEARTBEAT_MS } = {}) {
        this.pool = createPool({ connectionString, max, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS, keepAlive: true });
        this.heartbeatMs = heartbeatMs;
    }

    /** Runs the tasks on one agent one after the other. The database frees the lock of a connection it loses: the signal
     * then aborts, and a task it stopped starts over once, under a new lock. */
    run<T>(name: string, task: (held: AbortSignal) => Promise<T>): Promise<T> {
        return this.queue.run(name, async () => {
            try {
                return await this.runLocked(await this.connect(name), name, task);
            } catch (error) {
                if (!(error instanceof LockLost)) throw error;
            }
            return this.runLocked(await connectOnceReachable(this.pool), name, task);
        });
    }

    close(): Promise<void> {
        return this.pool.end();
    }

    private async connect(name: string): Promise<PoolClient> {
        try {
            return await this.pool.connect();
        } catch (cause) {
            const reason = cause instanceof Error ? cause.message : String(cause);
            throw new Error(`l'agent « ${name} » ne peut pas être réservé pour le moment (${reason}) : réessayez`, { cause });
        }
    }

    private async runLocked<T>(client: PoolClient, name: string, task: (held: AbortSignal) => Promise<T>): Promise<T> {
        const held = new AbortController();
        const lose = () => held.abort(new LockLost(name));
        client.on('error', lose).on('end', lose);
        let heartbeat: Heartbeat | undefined;
        try {
            await client.query('SELECT pg_advisory_lock(3, hashtext($1))', [name]);
            heartbeat = startHeartbeat(client, this.heartbeatMs, lose);
            return await task(held.signal);
        } finally {
            const answering = heartbeat?.stop() ?? false;
            client.off('error', lose).off('end', lose);
            await unlock(client, name, answering && !held.signal.aborted);
        }
    }
}

type Heartbeat = {
    /** False when the database has not answered the last beat. */
    stop: () => boolean;
};

// Without traffic, a connection may be closed as idle, or cut without either side being told.
function startHeartbeat(client: PoolClient, everyMs: number, lose: () => void): Heartbeat {
    let answered = true;
    const timer = setInterval(() => {
        if (!answered) return lose();
        answered = false;
        client.query('SELECT 1').then(() => {
            answered = true;
        }, lose);
    }, everyMs);
    return {
        stop: () => {
            clearInterval(timer);
            return answered;
        }
    };
}

// A lock that cannot be given back goes with its connection; what the task did stands.
async function unlock(client: PoolClient, name: string, usable: boolean): Promise<void> {
    if (!usable) return client.release(true);
    try {
        await client.query('SELECT pg_advisory_unlock(3, hashtext($1))', [name]);
        client.release();
    } catch {
        client.release(true);
    }
}
