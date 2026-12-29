import type { Pool, PoolClient } from 'pg';
import { digestOf } from '../../../shared/digest.ts';
import type { DeclaredDefinition, FileSaving, WorkspaceStorage } from '../application/ports.ts';
import type { AgentFiles } from '../domain/loaded-agent-files.ts';
import { type VersionFile, versionDigestOf } from '../domain/version-digest.ts';
import { writingAgent } from './postgres-database.ts';

export class PostgresWorkspaces implements WorkspaceStorage {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async names(): Promise<string[]> {
        const { rows } = await this.pool.query<{ name: string }>('SELECT name FROM factory.agents ORDER BY name');
        return rows.map(row => row.name);
    }

    create(name: string, files: AgentFiles): Promise<boolean> {
        return writingAgent(this.pool, name, async client => {
            const { rowCount } = await client.query('INSERT INTO factory.agents (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
            if (rowCount !== 1) return false;
            await client.query('DELETE FROM factory.deleted_agents WHERE name = $1', [name]);
            await client.query('INSERT INTO factory.draft_files (agent, path, content) SELECT $1, * FROM unnest($2::text[], $3::bytea[])', [
                name,
                [...files.keys()],
                [...files.values()].map(content => Buffer.from(content, 'utf8'))
            ]);
            return true;
        });
    }

    async uidOf(name: string): Promise<string | undefined> {
        const { rows } = await this.pool.query<{ uid: string }>('SELECT uid FROM factory.agents WHERE name = $1', [name]);
        return rows[0]?.uid;
    }

    async files(name: string): Promise<string[] | undefined> {
        const { rows } = await this.pool.query<{ paths: string[] }>(
            'SELECT ARRAY(SELECT path FROM factory.draft_files WHERE agent = name) AS paths FROM factory.agents WHERE name = $1',
            [name]
        );
        return rows[0]?.paths;
    }

    async contents(name: string): Promise<AgentFiles | undefined> {
        const { rows } = await this.pool.query<{ path: string | null; content: Buffer | null }>(
            'SELECT path, content FROM factory.agents LEFT JOIN factory.draft_files ON agent = name WHERE name = $1',
            [name]
        );
        if (rows.length === 0) return undefined;
        // An agent without a file still has its row, whose path is empty.
        return new Map(rows.flatMap(({ path, content }) => (path === null || content === null ? [] : [[path, content.toString('utf8')]])));
    }

    async read(name: string, path: string): Promise<string | undefined> {
        const { rows } = await this.pool.query<{ content: Buffer }>('SELECT content FROM factory.draft_files WHERE agent = $1 AND path = $2', [name, path]);
        return rows[0]?.content.toString('utf8');
    }

    write(name: string, path: string, content: string): Promise<FileSaving> {
        return writingAgent(this.pool, name, async client => {
            const deleted = await client.query('SELECT FROM factory.deleted_agents WHERE name = $1', [name]);
            if (deleted.rowCount !== 0) return { status: 'deleted' };
            const clash = await clashOf(client, name, path);
            if (clash !== undefined) return { status: 'clash', path: clash };
            await client.query('INSERT INTO factory.agents (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
            await client.query(
                `INSERT INTO factory.draft_files (agent, path, content) VALUES ($1, $2, $3)
                 ON CONFLICT (agent, path) DO UPDATE SET content = EXCLUDED.content`,
                [name, path, Buffer.from(content, 'utf8')]
            );
            return { status: 'written' };
        });
    }

    async readyDigestOf(name: string): Promise<string | undefined> {
        const { rows } = await this.pool.query<{ ready_digest: string | null }>('SELECT ready_digest FROM factory.agents WHERE name = $1', [name]);
        return rows[0]?.ready_digest ?? undefined;
    }

    async markReady(name: string, digest: string): Promise<void> {
        await this.pool.query('UPDATE factory.agents SET ready_digest = $2 WHERE name = $1', [name, digest]);
    }

    async eraseReady(name: string): Promise<void> {
        await this.pool.query('UPDATE factory.agents SET ready_digest = NULL WHERE name = $1', [name]);
    }

    freezeVersion(name: string, declared: DeclaredDefinition, leftOut: string[]): Promise<string | undefined> {
        return writingAgent(this.pool, name, async client => {
            const { rows: files } = await client.query<VersionFile>(
                'SELECT path, content FROM factory.draft_files WHERE agent = $1 AND path <> ALL($2::text[])',
                [name, leftOut]
            );
            const definition = files.find(file => file.path === declared.path)?.content.toString('utf8');
            if (definition === undefined || digestOf(definition) !== declared.digest) return undefined;
            const digest = versionDigestOf(files);
            // A version already kept under that digest holds the same files: an earlier publication of them.
            await client.query(
                `INSERT INTO factory.published_version_files (agent, digest, path, content)
                 SELECT agent, $2, path, content FROM factory.draft_files WHERE agent = $1 AND path <> ALL($3::text[])
                 ON CONFLICT DO NOTHING`,
                [name, digest, leftOut]
            );
            return digest;
        });
    }

    // The agent's files, versions, evaluation and publication go with its row.
    async delete(name: string): Promise<void> {
        await writingAgent(this.pool, name, async client => {
            await client.query('INSERT INTO factory.deleted_agents (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
            await client.query('DELETE FROM factory.agents WHERE name = $1', [name]);
        });
    }

    async isDeleted(name: string): Promise<boolean> {
        const { rowCount } = await this.pool.query('SELECT FROM factory.deleted_agents WHERE name = $1', [name]);
        return rowCount !== 0;
    }

    async lastEvaluation(name: string): Promise<string | undefined> {
        const { rows } = await this.pool.query<{ evaluation: string | null }>('SELECT evaluation FROM factory.agents WHERE name = $1', [name]);
        return rows[0]?.evaluation ?? undefined;
    }

    async writeEvaluation(name: string, result: string): Promise<void> {
        await this.pool.query('UPDATE factory.agents SET evaluation = $2 WHERE name = $1', [name, result]);
    }
}

// The database would keep both "skills" and "skills/leave.md", which no folder can hold: the agent could not start.
async function clashOf(client: PoolClient, name: string, path: string): Promise<string | undefined> {
    const { rows } = await client.query<{ path: string }>(
        `SELECT path FROM factory.draft_files
         WHERE agent = $1 AND (starts_with(path, $2::text || '/') OR starts_with($2::text, path || '/')) LIMIT 1`,
        [name, path]
    );
    return rows[0]?.path;
}
