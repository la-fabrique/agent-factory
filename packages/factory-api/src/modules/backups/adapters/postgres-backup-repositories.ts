import type { Pool } from 'pg';
import type { BackupRepositoryStorage } from '../application/ports.ts';
import type { BackupRepository } from '../domain/backup-repository.ts';

export class PostgresBackupRepositories implements BackupRepositoryStorage {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async list(): Promise<BackupRepository[]> {
        return (await this.pool.query<BackupRepository>('SELECT name, host, address FROM factory.backup_repositories ORDER BY name')).rows;
    }

    async find(name: string): Promise<BackupRepository | undefined> {
        const { rows } = await this.pool.query<BackupRepository>('SELECT name, host, address FROM factory.backup_repositories WHERE name = $1', [name]);
        return rows[0];
    }

    async save({ name, host, address }: BackupRepository): Promise<void> {
        await this.pool.query(
            `INSERT INTO factory.backup_repositories (name, host, address) VALUES ($1, $2, $3)
             ON CONFLICT (name) DO UPDATE SET host = EXCLUDED.host, address = EXCLUDED.address`,
            [name, host, address]
        );
    }

    async remove(name: string): Promise<boolean> {
        return (await this.pool.query('DELETE FROM factory.backup_repositories WHERE name = $1', [name])).rowCount === 1;
    }
}
