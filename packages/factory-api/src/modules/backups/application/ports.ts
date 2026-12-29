import type { BackupCommit, RepositoryState } from '../domain/backup-plan.ts';
import type { BackupRepository } from '../domain/backup-repository.ts';

export interface BackupRepositoryStorage {
    /** Every repository, by name. */
    list(): Promise<BackupRepository[]>;
    find(name: string): Promise<BackupRepository | undefined>;
    /** Replaces the repository of the same name. */
    save(repository: BackupRepository): Promise<void>;
    /** False when there is no such repository. */
    remove(name: string): Promise<boolean>;
}

export interface RepositoryAccess {
    /** The access entered for the repository; rejects with a BackupFailure without one. */
    of(repository: string): Promise<string>;
}

export interface WorkspaceFiles {
    /** Every file of the agent as it is at one moment, by path; undefined for an unknown agent. */
    filesOf(agent: string): Promise<ReadonlyMap<string, string> | undefined>;
}

/** A repository with what its host asks to let the factory in. */
export type OpenedRepository = { address: string; access: string };

/** Each operation rejects with a BackupFailure when the host does not do it. */
export interface GitHost {
    /** What the repository holds on its default branch and on this backup branch. */
    read(repository: OpenedRepository, branch: string): Promise<RepositoryState>;
    /** Adds the commit to the branch, created when missing; never rewrites it. */
    write(repository: OpenedRepository, backup: { branch: string; isNew: boolean; commit: BackupCommit; message: string }): Promise<void>;
    /** Asks to merge the branch into the default one, and gives the address a person opens. */
    openPullRequest(repository: OpenedRepository, request: { branch: string; into: string; title: string; body: string }): Promise<string>;
}
