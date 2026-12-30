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
    /** The access entered for the repository at its address; rejects with a RepositoryFailure without one. An access
     * entered for another address is never given: it would be sent to a host it was not entered for. */
    of(repository: BackupRepository): Promise<string>;
}

export interface WorkspaceFiles {
    /** Every file of the agent as it is at one moment, by path; undefined for an unknown agent. */
    filesOf(agent: string): Promise<ReadonlyMap<string, string> | undefined>;
}

export interface AgentDefinitions {
    /** True for the text of a definition: YAML that declares agents. */
    declaresAgents(text: string): boolean;
}

/** A repository with what its host asks to let the factory in. */
export type OpenedRepository = { address: string; access: string };

/** What a folder of a repository holds on a branch: its text files by path from the folder, and the paths of those left
 * out because no workspace keeps them (an image, a link) or because one alone is beyond the limit. */
export type FolderContent =
    | { status: 'read'; files: ReadonlyMap<string, string>; leftOut: string[] }
    | { status: 'no-branch'; branch: string }
    | { status: 'no-folder'; branch: string }
    | { status: 'too-large' };

/** branch: the default one when Paul chose none. maxBytes: beyond it for the text files, the reading stops; a file
 * beyond it alone is not read. */
export type FolderToRead = { folder: string; branch?: string; maxBytes: number };

/** Each operation rejects with a RepositoryFailure when the host does not do it. */
export interface GitHost {
    /** What the repository holds on its default branch and on this backup branch. */
    read(repository: OpenedRepository, branch: string): Promise<RepositoryState>;
    readFolder(repository: OpenedRepository, asked: FolderToRead): Promise<FolderContent>;
    /** The text of a file of the repository, by the id git gives it; undefined when it is not text. */
    textOf(repository: OpenedRepository, id: string): Promise<string | undefined>;
    /** Adds the commit to the branch, created when missing; never rewrites it. */
    write(repository: OpenedRepository, backup: { branch: string; isNew: boolean; commit: BackupCommit; message: string }): Promise<void>;
    /** Asks to merge the branch into the default one, and gives the address a person opens. */
    openPullRequest(repository: OpenedRepository, request: { branch: string; into: string; title: string; body: string }): Promise<string>;
}

export interface DefinitionCheck {
    /** Why the definition is refused for the teams of its creator; empty when it is accepted. */
    refusalsOf(definition: string, creatorTeams: string[]): Promise<string[]>;
}

// Only an agent whose definition passed the checks is kept.
export interface NewAgents {
    /** Keeps the agent with all its files, or nothing: false when the name is taken. */
    create(name: string, files: ReadonlyMap<string, string>): Promise<boolean>;
}
