import type { Pool } from 'pg';
import type { PublicationRecordStorage, PublishedTool } from '../application/ports.ts';
import { writingAgent } from './postgres-database.ts';

type PublicationRow = { tools: PublishedTool[] | null; digest: string | null; deactivation: string | null };

export class PostgresPublicationRecords implements PublicationRecordStorage {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async recordPublished(name: string, tools: PublishedTool[], digest?: string): Promise<void> {
        await this.pool.query(
            `INSERT INTO factory.publications (agent, tools, digest) VALUES ($1, $2, $3)
             ON CONFLICT (agent) DO UPDATE SET tools = EXCLUDED.tools, digest = EXCLUDED.digest, deactivation = NULL`,
            [name, JSON.stringify(tools), digest ?? null]
        );
    }

    async publishedDigestOf(name: string): Promise<string | undefined> {
        return (await this.read(name))?.digest ?? undefined;
    }

    async published(): Promise<Map<string, PublishedTool[]>> {
        const { rows } = await this.pool.query<{ agent: string; tools: PublishedTool[] }>(
            'SELECT agent, tools FROM factory.publications WHERE tools IS NOT NULL ORDER BY agent'
        );
        return new Map(rows.map(row => [row.agent, row.tools]));
    }

    async toolsOf(name: string): Promise<PublishedTool[] | undefined> {
        return (await this.read(name))?.tools ?? undefined;
    }

    async recordDeactivated(name: string, reason: string): Promise<void> {
        await writingAgent(this.pool, name, async client => {
            await client.query('UPDATE factory.agents SET ready_digest = NULL WHERE name = $1', [name]);
            await client.query('UPDATE factory.publications SET tools = NULL, digest = NULL, deactivation = $2 WHERE agent = $1', [name, reason]);
        });
    }

    async deactivationOf(name: string): Promise<string | undefined> {
        return (await this.read(name))?.deactivation ?? undefined;
    }

    async isKept(name: string): Promise<boolean> {
        return (await this.read(name)) !== undefined;
    }

    private async read(name: string): Promise<PublicationRow | undefined> {
        const { rows } = await this.pool.query<PublicationRow>('SELECT tools, digest, deactivation FROM factory.publications WHERE agent = $1', [name]);
        return rows[0];
    }
}
