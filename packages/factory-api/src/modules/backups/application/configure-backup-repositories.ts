import type { Json } from '../../../shared/json.ts';
import { type BackupRepository, repositoryOf } from '../domain/backup-repository.ts';
import type { BackupRepositoryStorage } from './ports.ts';

export class ConfigureBackupRepositories {
    private readonly storage: BackupRepositoryStorage;

    constructor(storage: BackupRepositoryStorage) {
        this.storage = storage;
    }

    list(): Promise<BackupRepository[]> {
        return this.storage.list();
    }

    /** Adds the repository or replaces the one of the same name; gives why when it cannot. */
    async configure(name: string, declared: Json | undefined): Promise<{ repository: BackupRepository } | { refused: string }> {
        const repository = repositoryOf(name, declared);
        if (typeof repository === 'string') return { refused: repository };
        await this.storage.save(repository);
        return { repository };
    }

    /** What was backed up there stays there. False when there is no such repository. */
    withdraw(name: string): Promise<boolean> {
        return this.storage.remove(name);
    }
}
